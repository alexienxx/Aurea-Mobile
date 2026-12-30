"""Local structural check. Requires the packages in ios-checks-windows.txt."""
from pathlib import Path
import json
import plistlib
import struct
import xml.etree.ElementTree as ET
from openstep_parser import OpenStepDecoder
from tree_sitter import Language, Parser
import tree_sitter_swift

ios=Path(__file__).resolve().parents[1]/'ios'
xcode=ios/'Aurea.xcodeproj'
with (xcode/'project.pbxproj').open(encoding='utf-8') as f:
    graph=OpenStepDecoder.ParseFromFile(f)
nodes=graph['objects']
assert nodes[graph['rootObject']]['developmentRegion']=='en'
targets=[nodes[key] for key in nodes[graph['rootObject']]['targets']]
assert {t['name'] for t in targets}=={'Aurea','AureaUITests'}
files=set()
for k,o in nodes.items():
    if o['isa']=='PBXFileReference' and o['sourceTree']=='<group>':
        assert (ios/o['path']).exists(),o['path']
    if o['isa']=='XCConfigurationList':
        assert {nodes[key]['name'] for key in o['buildConfigurations']}=={'Debug','Release'}
for target in targets:
    included={nodes[nodes[key]['fileRef']]['path'] for phase in target['buildPhases'] for key in nodes[phase]['files']}
    if target['name']=='Aurea':
        for config in nodes[target['buildConfigurationList']]['buildConfigurations']:
            project=nodes[graph['rootObject']]
            defaults=nodes[project['buildConfigurationList']]['buildConfigurations']
            base=next(nodes[key] for key in defaults if nodes[key]['name']==nodes[config]['name'])
            settings=base['buildSettings'] | nodes[config]['buildSettings']
            suffix='.lab' if nodes[config]['name']=='Debug' else ''
            assert settings['PRODUCT_BUNDLE_IDENTIFIER']=='io.github.alexienxx.aurea'+suffix
            assert str(settings['CURRENT_PROJECT_VERSION'])=='4'
            assert settings['MARKETING_VERSION']=='0.1.3'
        page=(ios/'../shared/Aurea.html').read_text(encoding='utf-8')
        assert '0.1.3 · Build 4' in page
        assert 'Created by Alexièn · Developed with Codex' in page
        assert included=={'Aurea/Studio.swift','Aurea/PrivacyInfo.xcprivacy','../shared/Aurea.html','Aurea/Assets.xcassets'}
    else:
        assert included=={'AureaUITests/StudioTests.swift'}
        assert nodes[nodes[target['dependencies'][0]]['target']]['name']=='Aurea'
    files.update(included)
scheme=ET.parse(xcode/'xcshareddata/xcschemes/Aurea.xcscheme')
for ref in scheme.findall('.//BuildableReference'):
    assert nodes[ref.attrib['BlueprintIdentifier']]['name']==ref.attrib['BlueprintName']
info=plistlib.loads((ios/'Aurea/Info.plist').read_bytes())
assert info['CFBundleDevelopmentRegion']=='en'
assert info['CFBundleVersion']=='$(CURRENT_PROJECT_VERSION)'
assert info['CFBundleShortVersionString']=='$(MARKETING_VERSION)'
assert len(info['UISupportedInterfaceOrientations'])==3
privacy=plistlib.loads((ios/'Aurea/PrivacyInfo.xcprivacy').read_bytes())
assert not any(privacy.values())
icon=ios/'Aurea/Assets.xcassets/AppIcon.appiconset'
data=json.loads((icon/'Contents.json').read_text())
png=(icon/data['images'][0]['filename']).read_bytes()
assert struct.unpack('>II',png[16:24])==(1024,1024) and png[25]==2
parser=Parser(Language(tree_sitter_swift.language()))
for file in sorted(files):
    if not file.endswith('.swift'):
        continue
    root=parser.parse((ios/file).read_bytes()).root_node
    if root.has_error:
        def errors(n):
            if n.is_error or n.is_missing:
                print(file, n.type, n.start_point, n.end_point)
            for child in n.children:
                if child.has_error:errors(child)
        errors(root)
        raise AssertionError('Swift syntax tree')
    print(file, 'syntax tree OK')
print('Project, scheme, dependency, resources, icon and property lists OK. No Apple SDK used.')