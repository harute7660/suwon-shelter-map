"""Build and sign the offline debug APK with the installed Android SDK and JDK."""

import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
NATIVE = ROOT / "android/app/src/main"
BUILD = ROOT / "android/build"
DEFAULT_APK = BUILD / "outputs/apk/debug/suwon-shelter-offline.apk"


def run(*args):
    subprocess.run([str(arg) for arg in args], check=True)


def recent(directory, pattern):
    matches = [(tuple(map(int, match.group(1).split("."))), path)
               for path in directory.iterdir() if path.is_dir()
               if (match := re.fullmatch(pattern, path.name))]
    if not matches:
        raise SystemExit(f"Install the Android SDK package for {directory}")
    return max(matches)[1]


def find_sdk():
    configured = [os.environ.get(key) for key in ("ANDROID_HOME", "ANDROID_SDK_ROOT")]
    candidates = [Path(v).expanduser() for v in configured if v]
    adb = shutil.which("adb")
    if adb:
        candidates.append(Path(adb).resolve().parent.parent)
    if os.environ.get("LOCALAPPDATA"):
        candidates.append(Path(os.environ["LOCALAPPDATA"]) / "Android/Sdk")
    candidates.extend([Path.home() / "Android/Sdk", Path.home() / "Library/Android/sdk"])
    for directory in candidates:
        if (directory / "platforms").is_dir() and (directory / "build-tools").is_dir():
            return directory
    raise SystemExit("Set ANDROID_HOME to an SDK with Android platform 35+ and Build Tools 35+.")


def java_tool(name):
    exe = name + (".exe" if os.name == "nt" else "")
    if os.environ.get("JAVA_HOME"):
        candidate = Path(os.environ["JAVA_HOME"]) / "bin" / exe
        if candidate.is_file():
            return candidate
    return shutil.which(name) or sys.exit(f"Install JDK 17 or later: {name} was not found.")


def build(assets, output, keystore=None):
    sdk = find_sdk()
    platform = recent(sdk / "platforms", r"android-(\d+(?:\.\d+)*)")
    build_tools = recent(sdk / "build-tools", r"(\d+(?:\.\d+)*)")
    if int(platform.name.split("-")[1].split(".")[0]) < 35 or int(build_tools.name.split(".")[0]) < 35:
        raise SystemExit("Install Android platform 35+ and Build Tools 35+.")
    jar = platform / "android.jar"
    suffix = ".exe" if os.name == "nt" else ""
    aapt = build_tools / ("aapt2" + suffix)
    java = java_tool("java")
    for expected in (".shelter-mobile-build", "index.html", "data/manifest.json",
                     "data/basemap/tiles.idx", "data/basemap/tiles.pack"):
        if not (assets / expected).is_file():
            raise SystemExit(f"Missing {expected} in {assets}. Build the mobile web assets first.")
    BUILD.mkdir(parents=True, exist_ok=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="apk-", dir=BUILD) as temp:
        work = Path(temp)
        source = work / "gen"
        classes = work / "classes"
        dex = work / "dex"
        for directory in (source, classes, dex):
            directory.mkdir()
        resources = work / "res.zip"
        package = work / "unsigned.apk"
        run(aapt, "compile", "--dir", NATIVE / "res", "-o", resources)
        compiled_apk = work / "resources.apk"
        run(aapt, "link", "-I", jar, "--manifest", NATIVE / "AndroidManifest.xml",
            "--java", source, "-o", compiled_apk, resources)
        sources = sorted((NATIVE / "java").rglob("*.java")) + sorted(source.rglob("*.java"))
        run(java_tool("javac"), "--release", "8", "-encoding", "UTF-8", "-classpath", jar,
            "-d", classes, *sources)
        class_jar = work / "classes.jar"
        with zipfile.ZipFile(class_jar, "w") as archive:
            for item in classes.rglob("*.class"):
                archive.write(item, item.relative_to(classes).as_posix())
        run(java, "-cp", build_tools / "lib/d8.jar", "com.android.tools.r8.D8",
            "--min-api", "26", "--lib", jar, "--output", dex, class_jar)
        with zipfile.ZipFile(compiled_apk) as compiled, zipfile.ZipFile(package, "w") as archive:
            for info in compiled.infolist():
                archive.writestr(info.filename, compiled.read(info), compress_type=info.compress_type)
            compressed = {".webp", ".png", ".jpg", ".jpeg", ".gz", ".woff2", ".pack", ".idx"}
            for item in sorted(assets.rglob("*")):
                relative = item.relative_to(assets)
                if not item.is_file() or any(part.startswith(".") for part in relative.parts):
                    continue
                if item.is_symlink() or not item.resolve().is_relative_to(assets):
                    raise SystemExit(f"Unexpected asset symlink: {relative}")
                method = zipfile.ZIP_STORED if item.suffix.lower() in compressed else zipfile.ZIP_DEFLATED
                archive.write(item, "assets/" + relative.as_posix(), compress_type=method)
            archive.write(dex / "classes.dex", "classes.dex")
        aligned = work / "aligned.apk"
        run(build_tools / ("zipalign" + suffix), "-f", "4", package, aligned)
        if keystore is not None and not keystore.is_file():
            raise SystemExit("The supplied debug signing keystore does not exist.")
        keystore = keystore or BUILD / "debug.keystore"
        if not keystore.exists():
            run(java_tool("keytool"), "-genkeypair", "-alias", "androiddebugkey", "-storetype",
                "PKCS12", "-keyalg", "RSA", "-keysize", "2048", "-validity", "3650", "-keystore",
                keystore, "-storepass", "android", "-keypass", "android",
                "-dname", "CN=Android Debug,O=Android,C=KR", "-noprompt")
        signed = work / "verified.apk"
        signer = build_tools / "lib/apksigner.jar"
        run(java, "-jar", signer, "sign", "--ks", keystore, "--ks-key-alias", "androiddebugkey",
            "--ks-pass", "pass:android", "--key-pass", "pass:android", "--v4-signing-enabled",
            "false", "--out", signed, aligned)
        run(java, "-jar", signer, "verify", "--verbose", signed)
        with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as draft:
            destination = Path(draft.name)
        try:
            shutil.copyfile(signed, destination)
            destination.replace(output)
        finally:
            destination.unlink(missing_ok=True)
    print(f"APK: {output} ({output.stat().st_size:,} bytes)")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, help="Use a previously built mobile dist directory.")
    parser.add_argument("--online-url", help="Public HTTPS address of the deployed full web service.")
    parser.add_argument("--output", type=Path, default=DEFAULT_APK)
    parser.add_argument("--basemap", type=Path, help="Complete Korean offline vector MBTiles")
    parser.add_argument("--keystore", type=Path, help="Existing Android debug keystore for an in-place upgrade")
    args = parser.parse_args()
    if args.assets and args.online_url:
        parser.error("--online-url must be set when building mobile assets, before using --assets")
    assets = args.assets or ROOT / "frontend/mobile/dist"
    if not args.assets:
        if not args.basemap or not args.basemap.is_file():
            parser.error("Provide --basemap NATIONAL.mbtiles or --assets with packaged offline tiles")
        cmd = [sys.executable, ROOT / "scripts/package_mobile_web.py"]
        cmd.extend(["--basemap", args.basemap])
        if args.online_url:
            cmd.extend(["--online-url", args.online_url])
        run(*cmd)
    build(assets.resolve(), args.output.resolve(), args.keystore)


if __name__ == "__main__":
    main()
