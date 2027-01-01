#!/usr/bin/env python3
"""Deterministic generator for ios/PianoVis.xcodeproj and shared scheme."""

from __future__ import annotations

import argparse
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
IOS_DIR = ROOT / "ios"
APP_DIR = IOS_DIR / "PianoVis"
SOURCES_DIR = APP_DIR / "Sources"
TESTS_DIR = IOS_DIR / "PianoVisTests"
NATIVE_DATA_DIR = APP_DIR / "Resources" / "NativeData"
XCODEPROJ_DIR = IOS_DIR / "PianoVis.xcodeproj"


def stable_id(seed: str) -> str:
    return hashlib.sha1(seed.encode("utf-8")).hexdigest()[:24].upper()


def collect_swift_files(directory: Path) -> list[Path]:
    if not directory.exists():
        return []
    return sorted(
        path for path in directory.rglob("*.swift") if path.is_file()
    )


def collect_swift_sources() -> list[Path]:
    return collect_swift_files(SOURCES_DIR)


def format_list(items: list[str], indent: str = "\t\t\t\t") -> str:
    return "".join(f"{indent}{item},\n" for item in items)


def generate_pbxproj(ui_tests: bool = False) -> tuple[str, str, str]:
    NATIVE_DATA_DIR.mkdir(parents=True, exist_ok=True)
    tests_dir = IOS_DIR / "PianoVisUITests" if ui_tests else TESTS_DIR
    test_name = tests_dir.name
    swift_files = collect_swift_sources()
    test_swift_files = collect_swift_files(tests_dir)
    # 两种工程各自收集测试，缺少对应的视觉测试时直接报告文件名。
    visual_test = tests_dir / ("VisualRegressionUITests.swift" if ui_tests else "VisualRegressionAuditTests.swift")
    if visual_test not in test_swift_files:
        raise FileNotFoundError(f"未找到视觉测试 {visual_test.name}")

    # Core object IDs
    project_id = stable_id("project:PianoVis")
    main_group_id = stable_id("group:main")
    app_group_id = stable_id("group:PianoVis")
    sources_group_id = stable_id("group:Sources")
    tests_group_id = stable_id("group:PianoVisTests")
    resources_group_id = stable_id("group:Resources")
    frameworks_group_id = stable_id("group:Frameworks")
    products_group_id = stable_id("group:Products")

    target_id = stable_id("target:PianoVis")
    product_ref_id = stable_id("product:PianoVis.app")

    test_target_id = stable_id("target:PianoVisTests")
    test_product_ref_id = stable_id("product:PianoVisTests.xctest")
    test_target_proxy_id = stable_id("proxy:PianoVisTests->PianoVis")
    test_target_dep_id = stable_id("dep:PianoVisTests->PianoVis")

    sources_phase_id = stable_id("phase:Sources")
    frameworks_phase_id = stable_id("phase:Frameworks")
    resources_phase_id = stable_id("phase:Resources")

    test_sources_phase_id = stable_id("phase:PianoVisTests:Sources")
    test_frameworks_phase_id = stable_id("phase:PianoVisTests:Frameworks")
    test_resources_phase_id = stable_id("phase:PianoVisTests:Resources")

    proj_cfg_list_id = stable_id("cfglist:project")
    proj_debug_cfg_id = stable_id("cfg:project:Debug")
    proj_release_cfg_id = stable_id("cfg:project:Release")

    target_cfg_list_id = stable_id("cfglist:target")
    target_debug_cfg_id = stable_id("cfg:target:Debug")
    target_release_cfg_id = stable_id("cfg:target:Release")

    test_target_cfg_list_id = stable_id("cfglist:target:PianoVisTests")
    test_target_debug_cfg_id = stable_id("cfg:target:PianoVisTests:Debug")
    test_target_release_cfg_id = stable_id("cfg:target:PianoVisTests:Release")

    build_files: list[str] = []
    file_refs: list[str] = []
    source_build_entries: list[str] = []
    test_source_build_entries: list[str] = []
    framework_build_entries: list[str] = []
    test_framework_build_entries: list[str] = []
    resource_build_entries: list[str] = []

    # Organize Sources into deterministic nested PBXGroups
    group_children: dict[str, list[str]] = {}
    group_names: dict[str, str] = {}
    group_ids: dict[str, str] = {"": sources_group_id}

    def ensure_group(rel_dir: str) -> str:
        if rel_dir in group_ids:
            return group_ids[rel_dir]
        parent = "" if "/" not in rel_dir else rel_dir.rsplit("/", 1)[0]
        parent_id = ensure_group(parent)
        gid = stable_id(f"group:Sources/{rel_dir}")
        group_ids[rel_dir] = gid
        group_names[rel_dir] = rel_dir.rsplit("/", 1)[-1]
        group_children.setdefault(parent_id, []).append(gid)
        return gid

    for swift_path in swift_files:
        rel = swift_path.relative_to(SOURCES_DIR).as_posix()
        rel_dir = "" if "/" not in rel else rel.rsplit("/", 1)[0]
        parent_gid = ensure_group(rel_dir)

        fref_id = stable_id(f"fref:Sources/{rel}")
        bfile_id = stable_id(f"bfile:Sources/{rel}")
        name = swift_path.name

        file_refs.append(
            f'\t\t{fref_id} /* {name} */ = {{isa = PBXFileReference; '
            f'lastKnownFileType = sourcecode.swift; path = "{name}"; '
            f'sourceTree = "<group>"; }};'
        )
        build_files.append(
            f'\t\t{bfile_id} /* {name} in Sources */ = {{isa = PBXBuildFile; '
            f'fileRef = {fref_id} /* {name} */; }};'
        )
        group_children.setdefault(parent_gid, []).append(fref_id)
        source_build_entries.append(f'{bfile_id} /* {name} in Sources */')

    # Organize PianoVisTests into deterministic nested PBXGroups
    test_group_children: dict[str, list[str]] = {}
    test_group_names: dict[str, str] = {}
    test_group_ids: dict[str, str] = {"": tests_group_id}

    def ensure_test_group(rel_dir: str) -> str:
        if rel_dir in test_group_ids:
            return test_group_ids[rel_dir]
        parent = "" if "/" not in rel_dir else rel_dir.rsplit("/", 1)[0]
        parent_id = ensure_test_group(parent)
        gid = stable_id(f"group:PianoVisTests/{rel_dir}")
        test_group_ids[rel_dir] = gid
        test_group_names[rel_dir] = rel_dir.rsplit("/", 1)[-1]
        test_group_children.setdefault(parent_id, []).append(gid)
        return gid

    for test_path in test_swift_files:
        rel = test_path.relative_to(tests_dir).as_posix()
        rel_dir = "" if "/" not in rel else rel.rsplit("/", 1)[0]
        parent_gid = ensure_test_group(rel_dir)

        fref_id = stable_id(f"fref:PianoVisTests/{rel}")
        bfile_id = stable_id(f"bfile:PianoVisTests/{rel}")
        name = test_path.name

        file_refs.append(
            f'\t\t{fref_id} /* {name} */ = {{isa = PBXFileReference; '
            f'lastKnownFileType = sourcecode.swift; path = "{name}"; '
            f'sourceTree = "<group>"; }};'
        )
        build_files.append(
            f'\t\t{bfile_id} /* {name} in Sources */ = {{isa = PBXBuildFile; '
            f'fileRef = {fref_id} /* {name} */; }};'
        )
        test_group_children.setdefault(parent_gid, []).append(fref_id)
        test_source_build_entries.append(f'{bfile_id} /* {name} in Sources */')

    # Resource file references
    entitlements_fref = stable_id("fref:PianoVis.entitlements")
    file_refs.append(
        f'\t\t{entitlements_fref} /* PianoVis.entitlements */ = {{isa = PBXFileReference; '
        f'lastKnownFileType = text.plist.entitlements; path = PianoVis.entitlements; sourceTree = "<group>"; }};'
    )

    info_plist_fref = stable_id("fref:Info.plist")
    file_refs.append(
        f'\t\t{info_plist_fref} /* Info.plist */ = {{isa = PBXFileReference; '
        f'lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; }};'
    )

    assets_fref = stable_id("fref:Assets.xcassets")
    assets_bfile = stable_id("bfile:Assets.xcassets")
    file_refs.append(
        f'\t\t{assets_fref} /* Assets.xcassets */ = {{isa = PBXFileReference; '
        f'lastKnownFileType = folder.assetcatalog; path = Assets.xcassets; sourceTree = "<group>"; }};'
    )
    build_files.append(
        f'\t\t{assets_bfile} /* Assets.xcassets in Resources */ = {{isa = PBXBuildFile; '
        f'fileRef = {assets_fref} /* Assets.xcassets */; }};'
    )
    resource_build_entries.append(f'{assets_bfile} /* Assets.xcassets in Resources */')

    privacy_fref = stable_id("fref:PrivacyInfo.xcprivacy")
    privacy_bfile = stable_id("bfile:PrivacyInfo.xcprivacy")
    file_refs.append(
        f'\t\t{privacy_fref} /* PrivacyInfo.xcprivacy */ = {{isa = PBXFileReference; '
        f'lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; }};'
    )
    build_files.append(
        f'\t\t{privacy_bfile} /* PrivacyInfo.xcprivacy in Resources */ = {{isa = PBXBuildFile; '
        f'fileRef = {privacy_fref} /* PrivacyInfo.xcprivacy */; }};'
    )
    resource_build_entries.append(f'{privacy_bfile} /* PrivacyInfo.xcprivacy in Resources */')

    storyboard_fref = stable_id("fref:LaunchScreen.storyboard")
    storyboard_bfile = stable_id("bfile:LaunchScreen.storyboard")
    file_refs.append(
        f'\t\t{storyboard_fref} /* LaunchScreen.storyboard */ = {{isa = PBXFileReference; '
        f'lastKnownFileType = file.storyboard; path = LaunchScreen.storyboard; sourceTree = "<group>"; }};'
    )
    build_files.append(
        f'\t\t{storyboard_bfile} /* LaunchScreen.storyboard in Resources */ = {{isa = PBXBuildFile; '
        f'fileRef = {storyboard_fref} /* LaunchScreen.storyboard */; }};'
    )
    resource_build_entries.append(f'{storyboard_bfile} /* LaunchScreen.storyboard in Resources */')

    # Localized InfoPlist.strings variant group
    strings_vg_id = stable_id("vgroup:InfoPlist.strings")
    strings_bfile = stable_id("bfile:InfoPlist.strings")
    en_strings_fref = stable_id("fref:en.lproj/InfoPlist.strings")
    zh_strings_fref = stable_id("fref:zh-Hans.lproj/InfoPlist.strings")
    file_refs.append(
        f'\t\t{en_strings_fref} /* en */ = {{isa = PBXFileReference; '
        f'lastKnownFileType = text.plist.strings; name = en; '
        f'path = en.lproj/InfoPlist.strings; sourceTree = "<group>"; }};'
    )
    file_refs.append(
        f'\t\t{zh_strings_fref} /* zh-Hans */ = {{isa = PBXFileReference; '
        f'lastKnownFileType = text.plist.strings; name = "zh-Hans"; '
        f'path = "zh-Hans.lproj/InfoPlist.strings"; sourceTree = "<group>"; }};'
    )
    build_files.append(
        f'\t\t{strings_bfile} /* InfoPlist.strings in Resources */ = {{isa = PBXBuildFile; '
        f'fileRef = {strings_vg_id} /* InfoPlist.strings */; }};'
    )
    resource_build_entries.append(f'{strings_bfile} /* InfoPlist.strings in Resources */')

    license_name = "BRAVURA_OFL.txt"
    license_ref = stable_id("fref:" + license_name)
    license_build = stable_id("bfile:" + license_name)
    license_path = "../../../docs/licenses/" + license_name
    file_refs.append(
        f'\t\t{license_ref} /* {license_name} */ = {{isa = PBXFileReference; lastKnownFileType = text; '
        f'path = "{license_path}"; sourceTree = "<group>"; }};'
    )
    build_files.append(
        f'\t\t{license_build} /* {license_name} in Resources */ = {{isa = PBXBuildFile; fileRef = {license_ref}; }};'
    )
    resource_build_entries.append(f'{license_build} /* {license_name} in Resources */')

    # NativeData folder reference
    native_data_fref = stable_id("fref:Resources/NativeData")
    native_data_bfile = stable_id("bfile:Resources/NativeData")
    file_refs.append(
        f'\t\t{native_data_fref} /* NativeData */ = {{isa = PBXFileReference; '
        f'lastKnownFileType = folder; path = NativeData; sourceTree = "<group>"; }};'
    )
    build_files.append(
        f'\t\t{native_data_bfile} /* NativeData in Resources */ = {{isa = PBXBuildFile; '
        f'fileRef = {native_data_fref} /* NativeData */; }};'
    )
    resource_build_entries.append(f'{native_data_bfile} /* NativeData in Resources */')

    # System libraries
    sqlite_fref = stable_id("fref:libsqlite3.tbd")
    sqlite_bfile = stable_id("bfile:libsqlite3.tbd")
    test_sqlite_bfile = stable_id("bfile:PianoVisTests:libsqlite3.tbd")
    file_refs.append(
        f'\t\t{sqlite_fref} /* libsqlite3.tbd */ = {{isa = PBXFileReference; '
        f'lastKnownFileType = "sourcecode.text-based-dylib-definition"; '
        f'name = libsqlite3.tbd; path = usr/lib/libsqlite3.tbd; sourceTree = SDKROOT; }};'
    )
    build_files.append(
        f'\t\t{sqlite_bfile} /* libsqlite3.tbd in Frameworks */ = {{isa = PBXBuildFile; '
        f'fileRef = {sqlite_fref} /* libsqlite3.tbd */; }};'
    )
    build_files.append(
        f'\t\t{test_sqlite_bfile} /* libsqlite3.tbd in Frameworks */ = {{isa = PBXBuildFile; '
        f'fileRef = {sqlite_fref} /* libsqlite3.tbd */; }};'
    )
    framework_build_entries.append(f'{sqlite_bfile} /* libsqlite3.tbd in Frameworks */')
    test_framework_build_entries.append(f'{test_sqlite_bfile} /* libsqlite3.tbd in Frameworks */')

    # Product references
    file_refs.append(
        f'\t\t{product_ref_id} /* PianoVis.app */ = {{isa = PBXFileReference; '
        f'explicitFileType = wrapper.application; includeInIndex = 0; '
        f'path = PianoVis.app; sourceTree = BUILT_PRODUCTS_DIR; }};'
    )
    file_refs.append(
        f'\t\t{test_product_ref_id} /* {test_name}.xctest */ = {{isa = PBXFileReference; '
        f'explicitFileType = wrapper.cfbundle; includeInIndex = 0; '
        f'path = {test_name}.xctest; sourceTree = BUILT_PRODUCTS_DIR; }};'
    )

    # Groups section
    groups_section: list[str] = [
        f'\t\t{main_group_id} = {{\n'
        f'\t\t\tisa = PBXGroup;\n'
        f'\t\t\tchildren = (\n'
        f'\t\t\t\t{app_group_id} /* PianoVis */,\n'
        f'\t\t\t\t{tests_group_id} /* {test_name} */,\n'
        f'\t\t\t\t{frameworks_group_id} /* Frameworks */,\n'
        f'\t\t\t\t{products_group_id} /* Products */,\n'
        f'\t\t\t);\n'
        f'\t\t\tsourceTree = "<group>";\n'
        f'\t\t}};',
        f'\t\t{app_group_id} /* PianoVis */ = {{\n'
        f'\t\t\tisa = PBXGroup;\n'
        f'\t\t\tchildren = (\n'
        f'\t\t\t\t{sources_group_id} /* Sources */,\n'
        f'\t\t\t\t{resources_group_id} /* Resources */,\n'
        f'\t\t\t\t{assets_fref} /* Assets.xcassets */,\n'
        f'\t\t\t\t{storyboard_fref} /* LaunchScreen.storyboard */,\n'
        f'\t\t\t\t{strings_vg_id} /* InfoPlist.strings */,\n'
        f'\t\t\t\t{privacy_fref} /* PrivacyInfo.xcprivacy */,\n'
        f'\t\t\t\t{entitlements_fref} /* PianoVis.entitlements */,\n'
        f'\t\t\t\t{info_plist_fref} /* Info.plist */,\n'
        f'\t\t\t);\n'
        f'\t\t\tpath = PianoVis;\n'
        f'\t\t\tsourceTree = "<group>";\n'
        f'\t\t}};',
        f'\t\t{resources_group_id} /* Resources */ = {{\n'
        f'\t\t\tisa = PBXGroup;\n'
        f'\t\t\tchildren = (\n'
        f'\t\t\t\t{license_ref} /* {license_name} */,\n'
        f'\t\t\t\t{native_data_fref} /* NativeData */,\n'
        f'\t\t\t);\n'
        f'\t\t\tpath = Resources;\n'
        f'\t\t\tsourceTree = "<group>";\n'
        f'\t\t}};',
        f'\t\t{frameworks_group_id} /* Frameworks */ = {{\n'
        f'\t\t\tisa = PBXGroup;\n'
        f'\t\t\tchildren = (\n'
        f'\t\t\t\t{sqlite_fref} /* libsqlite3.tbd */,\n'
        f'\t\t\t);\n'
        f'\t\t\tname = Frameworks;\n'
        f'\t\t\tsourceTree = "<group>";\n'
        f'\t\t}};',
        f'\t\t{products_group_id} /* Products */ = {{\n'
        f'\t\t\tisa = PBXGroup;\n'
        f'\t\t\tchildren = (\n'
        f'\t\t\t\t{product_ref_id} /* PianoVis.app */,\n'
        f'\t\t\t\t{test_product_ref_id} /* {test_name}.xctest */,\n'
        f'\t\t\t);\n'
        f'\t\t\tname = Products;\n'
        f'\t\t\tsourceTree = "<group>";\n'
        f'\t\t}};',
    ]

    for rel_dir in sorted(group_ids.keys()):
        gid = group_ids[rel_dir]
        path_name = "Sources" if rel_dir == "" else group_names[rel_dir]
        children_str = format_list(group_children.get(gid, []))
        groups_section.append(
            f'\t\t{gid} /* {path_name} */ = {{\n'
            f'\t\t\tisa = PBXGroup;\n'
            f'\t\t\tchildren = (\n'
            f'{children_str}'
            f'\t\t\t);\n'
            f'\t\t\tpath = "{path_name}";\n'
            f'\t\t\tsourceTree = "<group>";\n'
            f'\t\t}};'
        )

    for rel_dir in sorted(test_group_ids.keys()):
        gid = test_group_ids[rel_dir]
        path_name = test_name if rel_dir == "" else test_group_names[rel_dir]
        children_str = format_list(test_group_children.get(gid, []))
        groups_section.append(
            f'\t\t{gid} /* {path_name} */ = {{\n'
            f'\t\t\tisa = PBXGroup;\n'
            f'\t\t\tchildren = (\n'
            f'{children_str}'
            f'\t\t\t);\n'
            f'\t\t\tpath = "{path_name}";\n'
            f'\t\t\tsourceTree = "<group>";\n'
            f'\t\t}};'
        )

    common_target_settings = (
        '\t\t\t\tASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;\n'
        '\t\t\t\tASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME = "";\n'
        '\t\t\t\tCODE_SIGN_ENTITLEMENTS = PianoVis/PianoVis.entitlements;\n'
        '\t\t\t\tCODE_SIGN_STYLE = Automatic;\n'
        '\t\t\t\tCURRENT_PROJECT_VERSION = 21;\n'
        '\t\t\t\tDEVELOPMENT_TEAM = W26WBSVK66;\n'
        '\t\t\t\tENABLE_DEBUG_DYLIB = NO;\n'
        '\t\t\t\tENABLE_PREVIEWS = NO;\n'
        '\t\t\t\tGENERATE_INFOPLIST_FILE = NO;\n'
        '\t\t\t\tINFOPLIST_FILE = PianoVis/Info.plist;\n'
        '\t\t\t\tINFOPLIST_KEY_UIApplicationSupportsIndirectInputEvents = YES;\n'
        '\t\t\t\tIPHONEOS_DEPLOYMENT_TARGET = 16.0;\n'
        '\t\t\t\tLD_RUNPATH_SEARCH_PATHS = (\n'
        '\t\t\t\t\t"$(inherited)",\n'
        '\t\t\t\t\t"@executable_path/Frameworks",\n'
        '\t\t\t\t);\n'
        '\t\t\t\tMARKETING_VERSION = 1.2.1;\n'
        '\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = com.ypw.pianovis;\n'
        '\t\t\t\tPRODUCT_NAME = "$(TARGET_NAME)";\n'
        '\t\t\t\tSUPPORTED_PLATFORMS = "iphoneos iphonesimulator";\n'
        '\t\t\t\tSUPPORTS_MACCATALYST = NO;\n'
        '\t\t\t\tSUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = NO;\n'
        '\t\t\t\tSWIFT_EMIT_LOC_STRINGS = YES;\n'
        '\t\t\t\tSWIFT_VERSION = 5.0;\n'
        '\t\t\t\tTARGETED_DEVICE_FAMILY = "1,2";\n'
    )

    debug_target_settings = (
        '\t\t\t\tENABLE_TESTABILITY = YES;\n'
        + common_target_settings
    )

    common_test_target_settings = (
        ('\t\t\t\tTEST_TARGET_NAME = PianoVis;\n' if ui_tests else '\t\t\t\tBUNDLE_LOADER = "$(TEST_HOST)";\n')
        + '\t\t\t\tCODE_SIGN_STYLE = Automatic;\n'
        '\t\t\t\tCURRENT_PROJECT_VERSION = 21;\n'
        '\t\t\t\tDEVELOPMENT_TEAM = W26WBSVK66;\n'
        '\t\t\t\tENABLE_TESTABILITY = YES;\n'
        '\t\t\t\tGENERATE_INFOPLIST_FILE = YES;\n'
        '\t\t\t\tIPHONEOS_DEPLOYMENT_TARGET = 16.0;\n'
        '\t\t\t\tLD_RUNPATH_SEARCH_PATHS = (\n'
        '\t\t\t\t\t"$(inherited)",\n'
        '\t\t\t\t\t"@executable_path/Frameworks",\n'
        '\t\t\t\t\t"@loader_path/Frameworks",\n'
        '\t\t\t\t);\n'
        '\t\t\t\tMARKETING_VERSION = 1.2.1;\n'
        '\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = com.ypw.pianovis.tests;\n'
        '\t\t\t\tPRODUCT_NAME = "$(TARGET_NAME)";\n'
        '\t\t\t\tSUPPORTED_PLATFORMS = "iphoneos iphonesimulator";\n'
        '\t\t\t\tSUPPORTS_MACCATALYST = NO;\n'
        '\t\t\t\tSUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = NO;\n'
        '\t\t\t\tSWIFT_EMIT_LOC_STRINGS = NO;\n'
        '\t\t\t\tSWIFT_VERSION = 5.0;\n'
        '\t\t\t\tTARGETED_DEVICE_FAMILY = "1,2";\n'
        + ('' if ui_tests else '\t\t\t\tTEST_HOST = "$(BUILT_PRODUCTS_DIR)/PianoVis.app/$(BUNDLE_EXECUTABLE_FOLDER_PATH)/PianoVis";\n')
    )
    if ui_tests:
        common_test_target_settings = common_test_target_settings.replace('.tests;', '.uitests;')

    build_files_block = "\n".join(build_files)
    file_refs_block = "\n".join(file_refs)
    groups_block = "\n".join(groups_section)
    sources_entries_block = format_list(source_build_entries)
    test_sources_entries_block = format_list(test_source_build_entries)
    frameworks_entries_block = format_list(framework_build_entries)
    test_frameworks_entries_block = format_list(test_framework_build_entries)
    resources_entries_block = format_list(resource_build_entries)

    pbxproj = f"""// !$*UTF8*$!
{{
	archiveVersion = 1;
	classes = {{
	}};
	objectVersion = 56;
	objects = {{

/* Begin PBXBuildFile section */
{build_files_block}
/* End PBXBuildFile section */

/* Begin PBXContainerItemProxy section */
		{test_target_proxy_id} /* PBXContainerItemProxy */ = {{
			isa = PBXContainerItemProxy;
			containerPortal = {project_id} /* Project object */;
			proxyType = 1;
			remoteGlobalIDString = {target_id};
			remoteInfo = PianoVis;
		}};
/* End PBXContainerItemProxy section */

/* Begin PBXFileReference section */
{file_refs_block}
/* End PBXFileReference section */

/* Begin PBXFrameworksBuildPhase section */
		{frameworks_phase_id} /* Frameworks */ = {{
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (
{frameworks_entries_block}			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
		{test_frameworks_phase_id} /* Frameworks */ = {{
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (
{test_frameworks_entries_block}			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXFrameworksBuildPhase section */

/* Begin PBXGroup section */
{groups_block}
/* End PBXGroup section */

/* Begin PBXNativeTarget section */
		{target_id} /* PianoVis */ = {{
			isa = PBXNativeTarget;
			buildConfigurationList = {target_cfg_list_id} /* Build configuration list for PBXNativeTarget "PianoVis" */;
			buildPhases = (
				{sources_phase_id} /* Sources */,
				{frameworks_phase_id} /* Frameworks */,
				{resources_phase_id} /* Resources */,
			);
			buildRules = (
			);
			dependencies = (
			);
			name = PianoVis;
			productName = PianoVis;
			productReference = {product_ref_id} /* PianoVis.app */;
			productType = "com.apple.product-type.application";
		}};
		{test_target_id} /* {test_name} */ = {{
			isa = PBXNativeTarget;
			buildConfigurationList = {test_target_cfg_list_id} /* Build configuration list for PBXNativeTarget "{test_name}" */;
			buildPhases = (
				{test_sources_phase_id} /* Sources */,
				{test_frameworks_phase_id} /* Frameworks */,
				{test_resources_phase_id} /* Resources */,
			);
			buildRules = (
			);
			dependencies = (
				{test_target_dep_id} /* PBXTargetDependency */,
			);
			name = {test_name};
			productName = {test_name};
			productReference = {test_product_ref_id} /* {test_name}.xctest */;
			productType = "com.apple.product-type.bundle.{"ui-testing" if ui_tests else "unit-test"}";
		}};
/* End PBXNativeTarget section */

/* Begin PBXProject section */
		{project_id} /* Project object */ = {{
			isa = PBXProject;
			attributes = {{
				BuildIndependentTargetsInParallel = 1;
				LastSwiftUpdateCheck = 1600;
				LastUpgradeCheck = 1600;
				TargetAttributes = {{
					{target_id} = {{
						CreatedOnToolsVersion = 16.0;
						DevelopmentTeam = W26WBSVK66;
						ProvisioningStyle = Automatic;
					}};
					{test_target_id} = {{
						CreatedOnToolsVersion = 16.0;
						DevelopmentTeam = W26WBSVK66;
						ProvisioningStyle = Automatic;
						TestTargetID = {target_id};
					}};
				}};
			}};
			buildConfigurationList = {proj_cfg_list_id} /* Build configuration list for PBXProject "PianoVis" */;
			compatibilityVersion = "Xcode 14.0";
			developmentRegion = en;
			hasScannedForEncodings = 0;
			knownRegions = (
				en,
				"zh-Hans",
				Base,
			);
			mainGroup = {main_group_id};
			productRefGroup = {products_group_id} /* Products */;
			projectDirPath = "{".." if ui_tests else ""}";
			projectRoot = "";
			targets = (
				{target_id} /* PianoVis */,
				{test_target_id} /* {test_name} */,
			);
		}};
/* End PBXProject section */

/* Begin PBXResourcesBuildPhase section */
		{resources_phase_id} /* Resources */ = {{
			isa = PBXResourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
{resources_entries_block}			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
		{test_resources_phase_id} /* Resources */ = {{
			isa = PBXResourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXResourcesBuildPhase section */

/* Begin PBXSourcesBuildPhase section */
		{sources_phase_id} /* Sources */ = {{
			isa = PBXSourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
{sources_entries_block}			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
		{test_sources_phase_id} /* Sources */ = {{
			isa = PBXSourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
{test_sources_entries_block}			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXSourcesBuildPhase section */

/* Begin PBXTargetDependency section */
		{test_target_dep_id} /* PBXTargetDependency */ = {{
			isa = PBXTargetDependency;
			target = {target_id} /* PianoVis */;
			targetProxy = {test_target_proxy_id} /* PBXContainerItemProxy */;
		}};
/* End PBXTargetDependency section */

/* Begin PBXVariantGroup section */
		{strings_vg_id} /* InfoPlist.strings */ = {{
			isa = PBXVariantGroup;
			children = (
				{en_strings_fref} /* en */,
				{zh_strings_fref} /* zh-Hans */,
			);
			name = InfoPlist.strings;
			sourceTree = "<group>";
		}};
/* End PBXVariantGroup section */

/* Begin XCBuildConfiguration section */
		{proj_debug_cfg_id} /* Debug */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
				ALWAYS_SEARCH_USER_PATHS = NO;
				CLANG_ANALYZER_NONNULL = YES;
				CLANG_CXX_LANGUAGE_STANDARD = "gnu++20";
				CLANG_ENABLE_MODULES = YES;
				CLANG_ENABLE_OBJC_ARC = YES;
				COPY_PHASE_STRIP = NO;
				DEBUG_INFORMATION_FORMAT = dwarf;
				ENABLE_STRICT_OBJC_MSGSEND = YES;
				ENABLE_TESTABILITY = YES;
				GCC_DYNAMIC_NO_PIC = NO;
				GCC_OPTIMIZATION_LEVEL = 0;
				GCC_PREPROCESSOR_DEFINITIONS = (
					"DEBUG=1",
					"$(inherited)",
				);
				IPHONEOS_DEPLOYMENT_TARGET = 16.0;
				MTL_ENABLE_DEBUG_INFO = INCLUDE_SOURCE;
				MTL_FAST_MATH = YES;
				ONLY_ACTIVE_ARCH = YES;
				SDKROOT = iphoneos;
				SWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG;
				SWIFT_OPTIMIZATION_LEVEL = "-Onone";
			}};
			name = Debug;
		}};
		{proj_release_cfg_id} /* Release */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
				ALWAYS_SEARCH_USER_PATHS = NO;
				CLANG_ANALYZER_NONNULL = YES;
				CLANG_CXX_LANGUAGE_STANDARD = "gnu++20";
				CLANG_ENABLE_MODULES = YES;
				CLANG_ENABLE_OBJC_ARC = YES;
				COPY_PHASE_STRIP = NO;
				DEBUG_INFORMATION_FORMAT = "dwarf-with-dsym";
				ENABLE_NS_ASSERTIONS = NO;
				ENABLE_STRICT_OBJC_MSGSEND = YES;
				IPHONEOS_DEPLOYMENT_TARGET = 16.0;
				MTL_ENABLE_DEBUG_INFO = NO;
				MTL_FAST_MATH = YES;
				SDKROOT = iphoneos;
				SWIFT_COMPILATION_MODE = wholemodule;
				SWIFT_OPTIMIZATION_LEVEL = "-O";
				VALIDATE_PRODUCT = YES;
			}};
			name = Release;
		}};
		{target_debug_cfg_id} /* Debug */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
{debug_target_settings}			}};
			name = Debug;
		}};
		{target_release_cfg_id} /* Release */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
{common_target_settings}			}};
			name = Release;
		}};
		{test_target_debug_cfg_id} /* Debug */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
{common_test_target_settings}			}};
			name = Debug;
		}};
		{test_target_release_cfg_id} /* Release */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
{common_test_target_settings}			}};
			name = Release;
		}};
/* End XCBuildConfiguration section */

/* Begin XCConfigurationList section */
		{proj_cfg_list_id} /* Build configuration list for PBXProject "PianoVis" */ = {{
			isa = XCConfigurationList;
			buildConfigurations = (
				{proj_debug_cfg_id} /* Debug */,
				{proj_release_cfg_id} /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		}};
		{target_cfg_list_id} /* Build configuration list for PBXNativeTarget "PianoVis" */ = {{
			isa = XCConfigurationList;
			buildConfigurations = (
				{target_debug_cfg_id} /* Debug */,
				{target_release_cfg_id} /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		}};
		{test_target_cfg_list_id} /* Build configuration list for PBXNativeTarget "{test_name}" */ = {{
			isa = XCConfigurationList;
			buildConfigurations = (
				{test_target_debug_cfg_id} /* Debug */,
				{test_target_release_cfg_id} /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		}};
/* End XCConfigurationList section */
	}};
	rootObject = {project_id} /* Project object */;
}}
"""
    return pbxproj, target_id, test_target_id


def generate_xcscheme(target_id: str, test_target_id: str, test_name: str, project_path: str) -> str:
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<Scheme
   LastUpgradeVersion = "1600"
   version = "1.7">
   <BuildAction
      parallelizeBuildables = "YES"
      buildImplicitDependencies = "YES"
      buildArchitectures = "Automatic">
      <BuildActionEntries>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
            <BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "{target_id}"
               BuildableName = "PianoVis.app"
               BlueprintName = "PianoVis"
               ReferencedContainer = "container:{project_path}">
            </BuildableReference>
         </BuildActionEntry>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "NO"
            buildForProfiling = "NO"
            buildForArchiving = "NO"
            buildForAnalyzing = "NO">
            <BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "{test_target_id}"
               BuildableName = "{test_name}.xctest"
               BlueprintName = "{test_name}"
               ReferencedContainer = "container:{project_path}">
            </BuildableReference>
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      shouldUseLaunchSchemeArgsEnv = "YES"
      shouldAutocreateTestPlan = "YES">
      <Testables>
         <TestableReference
            skipped = "NO"
            parallelizable = "NO">
            <BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "{test_target_id}"
               BuildableName = "{test_name}.xctest"
               BlueprintName = "{test_name}"
               ReferencedContainer = "container:{project_path}">
            </BuildableReference>
         </TestableReference>
      </Testables>
   </TestAction>
   <LaunchAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      launchStyle = "0"
      useCustomWorkingDirectory = "NO"
      ignoresPersistentStateOnLaunch = "NO"
      debugDocumentVersioning = "YES"
      debugServiceExtension = "internal"
      allowLocationSimulation = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         <BuildableReference
            BuildableIdentifier = "primary"
            BlueprintIdentifier = "{target_id}"
            BuildableName = "PianoVis.app"
            BlueprintName = "PianoVis"
            ReferencedContainer = "container:{project_path}">
         </BuildableReference>
      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction
      buildConfiguration = "Release"
      shouldUseLaunchSchemeArgsEnv = "YES"
      savedToolIdentifier = ""
      useCustomWorkingDirectory = "NO"
      debugDocumentVersioning = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         <BuildableReference
            BuildableIdentifier = "primary"
            BlueprintIdentifier = "{target_id}"
            BuildableName = "PianoVis.app"
            BlueprintName = "PianoVis"
            ReferencedContainer = "container:{project_path}">
         </BuildableReference>
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>
   <ArchiveAction
      buildConfiguration = "Release"
      revealArchiveInOrganizer = "YES">
   </ArchiveAction>
</Scheme>
"""


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ui-tests", action="store_true", help="Generate an isolated XCUITest project in ios/build")
    args = parser.parse_args()
    project = IOS_DIR / "build" / XCODEPROJ_DIR.name if args.ui_tests else XCODEPROJ_DIR
    schemes_dir = project / "xcshareddata" / "xcschemes"
    schemes_dir.mkdir(parents=True, exist_ok=True)
    pbxproj_path = project / "project.pbxproj"
    scheme_path = schemes_dir / ("PianoVisUITests.xcscheme" if args.ui_tests else "PianoVis.xcscheme")

    content, target_id, test_target_id = generate_pbxproj(args.ui_tests)
    pbxproj_path.write_text(content, encoding="utf-8")

    test_name = "PianoVisUITests" if args.ui_tests else TESTS_DIR.name
    scheme_content = generate_xcscheme(target_id, test_target_id, test_name, project.relative_to(IOS_DIR).as_posix())
    scheme_path.write_text(scheme_content, encoding="utf-8")
    print(f"Generated {pbxproj_path} and {scheme_path}.")


if __name__ == "__main__":
    main()
