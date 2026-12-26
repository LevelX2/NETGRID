from pathlib import Path
import hashlib,json,zipfile,os
root=Path('/opt/netgrid/legacy')
assert not root.exists() and Path('/run/systemd/system').is_dir()
root.mkdir()
index=json.loads(Path('/pilot/assets-game-v1.index.json').read_text())
assert len(index['bindings'])==2930
with zipfile.ZipFile('/pilot/assets-game-v1-part-0001.zip') as archive:
 for b in index['bindings']:
  h=b['sha256']
  data=archive.read(index['sources'][h]['entry'])
  assert hashlib.sha256(data).hexdigest()==h and len(data)==b['byteSize']
  target=(root/b['logicalPath']).resolve()
  assert target.is_relative_to(root)
  target.parent.mkdir(exist_ok=True,parents=True)
  with target.open('xb') as f:f.write(data)
  target.chmod(0o444)
card=Path('/var/lib/netgrid/card-images')
card.mkdir()
for path in root.glob('generated-*'):(card/path.name).symlink_to(path)
de=Path('/var/lib/netgrid/card-assets/localized')
de.mkdir(parents=True)
(de/'de').symlink_to(root/'de')
print('LEGACY_OK',len(index['bindings']))
