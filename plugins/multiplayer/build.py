"""Build in an isolated directory with the installed MSFS 2024 SDK."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile

HERE = Path(__file__).resolve().parent
PACKAGE = "qiuyue-msfs2024-multiplayer"
SRC = HERE / "PackageSources"
PROJ = "QYMultiplayer.xml"
DESC = HERE / "PackageDefinitions" / f"{PACKAGE}.xml"
SPB = Path("InGamePanels/QYMultiplayer.spb")
SERVICE = Path("InGamePanels/QYMultiplayerKeys.spb")
DESCRIPTORS = (SPB, SERVICE)
LICENSE_ASSET = "html_ui/InGamePanels/QYMultiplayer/LICENSE.txt"
BUNDLED = HERE / "sdk" / "compiled"
PANEL = SRC / "InGamePanels" / PROJ
VERSION = ET.parse(DESC).getroot().attrib["Version"]


def require(ok, detail):
    if not ok:
        raise RuntimeError(detail)


def verify_sources():
    ET.parse(HERE / PROJ)
    require(ET.parse(DESC).getroot().get("Name") == PACKAGE, "Wrong package")
    spec = ET.parse(PANEL).getroot().find("InGamePanels.InGamePanelDefinition")
    require(spec is not None, "Missing definition")
    html = (SRC / spec.get("url")).read_text(encoding="utf-8")
    require('panel-id="' + spec.get("id") + '"' in html, "Panel ID mismatch")
    for flag in ["buttonVisible", "managedByToolbar"]:
        require(spec.get(flag) == "true", "Missing " + flag)
    require(spec.get("headerVisible") == "false" and "qy-handle" in html, "Custom header required")
    service = ET.parse(SRC / SERVICE.with_suffix(".xml")).getroot().find("InGamePanels.InGamePanelDefinition")
    require(service is not None and service.get("managedByToolbar") == "false" and
            service.get("buttonVisible") == "false", "Shortcut view must be independent and hidden")
    require(service.get("DependsOnToolBarAction") == "false" and
            service.get("DependsOnSRToolBar") == "false" and
            service.findtext("ShowOnEvent") == "CHAIN_MESSAGE_FLIGHT_END_LOADING",
            "The shortcut view must load at flight start, even when the main panel stays closed")
    hidden = (SRC / service.get("url")).read_text("utf-8")
    require('panel-id="' + service.get("id") + '"' in hidden, "Key service ID mismatch")
    icon = spec.get("icon") + ".svg"
    images = [SRC / "html_ui" / folder / icon for folder in ("icons/toolbar", "Textures/Menu/toolbar")]
    require(images[0].read_bytes() == images[1].read_bytes(), "Icon copies do not match")
    ET.parse(images[0])
    for asset in ("panel.css", "flight.js", "panel.js", "keys.js", "shortcuts.js", "i18n.js"):
        require(("./" + asset) in html and (SRC / spec.get("url")).with_name(asset).is_file(), asset)
    for asset in ("flight.js", "keys.js", "shortcuts.js", "service.js"):
        require(("./" + asset) in hidden and (SRC / service.get("url")).with_name(asset).is_file(), asset)


def build_sdk(work):
    sdk = Path(os.getenv("MSFS2024_SDK", r"C:\MSFS 2024 SDK"))
    compiler = sdk / "Tools/bin/fspackagetool.exe"
    require(compiler.is_file(), "MSFS 2024 SDK not found")
    # Do not attach the package builder to a flight.
    info = subprocess.run(["tasklist.exe", "/FI", "IMAGENAME eq FlightSimulator2024.exe", "/NH"],
                          capture_output=True, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    require(b"flightsimulator2024.exe" not in info.stdout.lower(),
            "MSFS 2024 is still running. Build after the simulator exits.")
    shutil.copy2(HERE / PROJ, work)
    shutil.copytree(DESC.parent, work / DESC.parent.name)
    shutil.copytree(SRC, work / SRC.name)
    cmd = [str(compiler), str(work / PROJ), "-nopause"]
    print("SDK build directory:", work, flush=True)
    with (work / "build.log").open("wb") as log:
        result = subprocess.run(cmd, cwd=work, stdout=log, stderr=subprocess.STDOUT,
                                creationflags=subprocess.CREATE_NO_WINDOW,
                                timeout=420, check=False)
    package = work / "Packages" / PACKAGE
    if result.returncode not in (0, 0x87E50043) or not all((package / f).is_file() for f in DESCRIPTORS):
        print((work / "build.log").read_bytes().decode("utf-8", errors="replace")[-4500:])
        raise RuntimeError(f"PackageTool returned {result.returncode}. Check {work / 'build.log'}")
    if result.returncode:
        print(f"Package Tool reported 0x{result.returncode:08X}. Validating every generated file.")
    return package


def descriptor_stamp():
    return hashlib.sha256(b"".join((SRC / path.with_suffix(".xml")).read_bytes()
                                   for path in DESCRIPTORS)).hexdigest()


def compile_panel(out):
    # A cached .spb is valid for this one XML only. CSS and JS need no recompilation.
    work = Path(tempfile.mkdtemp(prefix="QYMultiplayer-"))
    build_sdk(work)
    return cache_sdk(work, out)


def verify_sdk(work):
    built = work / "Packages" / PACKAGE
    check_package(built, require_license=False)
    for rel in DESCRIPTORS:
        source = rel.with_suffix(".xml")
        require((work / SRC.name / source).read_bytes() == (SRC / source).read_bytes(),
                "SDK used different XML for " + str(rel))
        content = (built / rel).read_bytes()
        require(content.startswith(b"\xac\xeb") and len(content) > 300, "Invalid SPB: " + rel.name)
    payload = compiled_content(built / "InGamePanels")
    for rel, source in payload.items():
        require((built / rel).read_bytes() == source.read_bytes(), "Mismatch: " + rel)
    require(len(payload) + 2 == sum(p.is_file() for p in built.rglob("*")), "Unexpected SDK files")


def cache_sdk(work, out):
    verify_sdk(work)
    built = work / "Packages" / PACKAGE
    cache = out / "sdk"
    cache.mkdir(exist_ok=True)
    for rel in DESCRIPTORS:
        shutil.copy2(built / rel, cache / rel.name)
    for name in ("manifest.json", "layout.json"):
        shutil.copy2(built / name, cache / name)
    (cache / "payload.sha256").write_text(payload_stamp(compiled_content(cache)), encoding="ascii")
    shutil.copy2(work / "build.log", cache / "build.log")
    (cache / "descriptor.sha256").write_text(descriptor_stamp(), encoding="ascii")
    return cache


def write_json(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def export_sources(out, cache=BUNDLED):
    files = [HERE / "README.md", HERE / "README.zh-CN.md", HERE / "LICENSE",
             HERE / "build.py", HERE / PROJ, DESC]
    files.extend((HERE / "docs" / "images").glob("*.png"))
    files.extend(path for path in SRC.rglob("*") if path.is_file() and
                 path.suffix.lower() in {".xml", ".html", ".js", ".css", ".svg"})
    files.extend((HERE / "tests").glob("*.cjs"))
    archive = out / f"{PACKAGE}-{VERSION}-source.zip"
    paths = {path.relative_to(HERE).as_posix(): path for path in files}
    # A fresh SDK build can contain newer descriptors than the repository.
    # Include the exact pair used for this release in the standalone source ZIP.
    for filename in [p.name for p in DESCRIPTORS] + ["descriptor.sha256"]:
        paths["sdk/compiled/" + filename] = cache / filename
    with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=9) as z:
        for rel, path in sorted(paths.items()):
            z.write(path, "msfs-multiplayer/" + rel)
    with ZipFile(archive) as z:
        require(z.testzip() is None and len(z.infolist()) == len(paths), "Bad source zip")
        for rel, path in paths.items():
            require(z.read("msfs-multiplayer/" + rel) == path.read_bytes(),
                    "Source mismatch: " + str(path))
    shutil.copy2(HERE / "README.md", out / "README.md")
    print("Verified source package:", archive)


def compiled_content(cache):
    return ({path.relative_to(SRC).as_posix(): path for path in (SRC / "html_ui").rglob("*")
             if path.is_file() and path.suffix.lower() in {".html", ".js", ".css", ".svg"}}
            | {path.as_posix(): cache / path.name for path in DESCRIPTORS})


def payload_stamp(files):
    digests = [p + "=" + hashlib.sha256(f.read_bytes()).hexdigest() for p, f in sorted(files.items())]
    return hashlib.sha256("\n".join(digests).encode("utf8")).hexdigest()


def assemble(out, cache):
    for rel in DESCRIPTORS:
        spb = cache / rel.name
        require(spb.read_bytes().startswith(b"\xac\xeb") and spb.stat().st_size > 300,
                "Invalid SDK panel descriptor: " + rel.name)
    payload = compiled_content(cache)
    payload[LICENSE_ASSET] = HERE / "LICENSE"
    package = out / PACKAGE
    # No recursive deletes or mirroring of a live Community folder.
    require(not package.is_symlink(), "Cannot build through a link")
    if package.exists():
        existing = {f.relative_to(package).as_posix() for f in package.rglob("*") if f.is_file()}
        require(existing <= set(payload) | {"manifest.json", "layout.json"},
                "Unexpected files in the output folder. Choose a new --out directory.")
    records = []
    for rel, source in sorted(payload.items(), key=lambda item: item[0].lower()):
        target = package / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        require(target.resolve().is_relative_to(package.resolve()), "Output path escapes package")
        shutil.copy2(source, target)
        stat = target.stat()
        records.append({"path": rel.lower(), "size": stat.st_size,
                        "date": stat.st_mtime_ns // 100 + 116444736000000000})
    write_json(package / "layout.json", {"content": records})
    manifest = {
        "dependencies": [], "content_type": "MISC", "title": "Multiplayer",
        "manufacturer": "", "creator": "qiuyue", "package_version": VERSION,
        "minimum_game_version": "1.9.37", "minimum_compatibility_version": "9.35.0.265",
        "export_type": "Community", "builder": "Microsoft Flight Simulator 2024",
        "package_order_hint": "UI_PATCH",
        "release_notes": {"neutral": {"LastUpdate": "", "OlderHistory": ""}},
        "total_package_size": str(sum(x["size"] for x in records))
    }
    write_json(package / "manifest.json", manifest)
    # Retain the SDK's exact metadata when none of its inputs have changed.
    stamp = cache / "payload.sha256"
    if (stamp.is_file() and stamp.read_text("ascii") == payload_stamp(payload)
            and json.loads((cache / "manifest.json").read_text("utf-8-sig"))["package_version"] == VERSION):
        for name in ("layout.json", "manifest.json"):
            shutil.copy2(cache / name, package / name)
    check_package(package)
    archive = out / (PACKAGE + "-" + VERSION + ".zip")
    with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=9) as z:
        for path in sorted(package.rglob("*")):
            if path.is_file():
                z.write(path, path.relative_to(out).as_posix())
    with ZipFile(archive) as z:
        require(z.testzip() is None and len(z.infolist()) == len(records) + 2, "Bad zip")
        for item in z.namelist():
            require(item.startswith(PACKAGE + "/") and z.read(item) == (out / item).read_bytes(), item)
    print("Package:", archive)
    print("SHA256:", hashlib.sha256(archive.read_bytes()).hexdigest())


def check_package(package, require_license=True):
    manifest = json.loads((package / "manifest.json").read_text("utf-8"))
    data = json.loads((package / "layout.json").read_text("utf-8"))["content"]
    files = {p.relative_to(package).as_posix().lower(): p for p in package.rglob("*")
             if p.is_file() and p.name not in ("manifest.json", "layout.json")}
    require(set(files) == {item["path"] for item in data} and len(files) == len(data), "Bad layout")
    for item in data:
        path = files[item["path"]]
        require(path.stat().st_size == item["size"] > 0, "Bad size: " + str(path))
    require(all(p.as_posix().lower() in files for p in DESCRIPTORS)
            and manifest["package_version"] == VERSION, "Bad package")
    require(int(manifest["total_package_size"]) == sum(x["size"] for x in data), "Bad package size")
    if require_license:
        require(LICENSE_ASSET.lower() in files and
                files[LICENSE_ASSET.lower()].read_bytes() == (HERE / "LICENSE").read_bytes(),
                "Missing or outdated license notice")
    print(f"Verified {len(files)} assets in {package}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=HERE / "dist")
    parser.add_argument("--verify", type=Path, help="Only verify a built package directory")
    parser.add_argument("--reuse", action="store_true", help="Reuse this project's SDK build for unchanged XML")
    parser.add_argument("--source-only", action="store_true", help="Check and zip the source without starting the SDK")
    options = parser.parse_args()
    verify_sources()
    if options.verify:
        return check_package(options.verify.resolve())
    out = options.out.resolve()
    out.mkdir(exist_ok=True, parents=True)
    require(out != HERE and not out.is_relative_to(SRC), "Choose a separate build folder")
    if options.source_only:
        export_sources(out)
        return
    if options.reuse:
        stamp = descriptor_stamp()
        cache = next((path for path in (out / "sdk", BUNDLED)
                      if (path / "descriptor.sha256").is_file() and
                      (path / "descriptor.sha256").read_text("ascii").strip() == stamp and
                      all((path / item.name).is_file() for item in DESCRIPTORS)), None)
        require(cache is not None, "Panel XML changed. Close the sim and run build.py without --reuse.")
    else:
        cache = compile_panel(out)
    export_sources(out, cache)
    assemble(out, cache)


if __name__ == "__main__":
    main()
