from __future__ import annotations
import gzip
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('checkpoint_export',here/'corp-g2-fortwahl-export.py')
export=importlib.util.module_from_spec(spec)
spec.loader.exec_module(export)
planbytes=(here.parent/'.dot/001/01-Pilotplan.json').read_bytes()
plan=json.loads(planbytes)
controller='e'*40

def jbytes(x): return (json.dumps(x,ensure_ascii=False)+'\n').encode()
def wrap(x): return jbytes(dict(schema='corp-g2-private-storage-v1',bound='c'*64,sha256='d'*64,data=x))

def zero():
    m=jbytes(dict(binding=dict(id=export.SERIES),controllerCommit=controller))
    return {'pilot-manifest.json':m,'pilot-plan.json':planbytes,'checkpoints/experiment.json':wrap(dict(binding=dict(id=export.SERIES,manifestSha256=export.sha(m)),workerBudgetSeconds=360000))}
def completed_game(intrusion=False):
    a=zero()
    origin=plan['pilot'][0]
    decks={d['deckId']:d['nativeDeckHash'] for g in plan['development'].values() for d in g}
    game={k:None for k in export.GAME_KEYS}
    game.update(start=origin,lane='B',deckHashes={k:decks[origin[k]] for k in ('corp','runner')},
                replay={'events':[{'secret':'synthetic negative fixture'}]} if intrusion else {'events':[]},
                result={'replayOk':True,'winner':'corp'})
    name=f"{origin['id']}-b-1.json.gz"
    packed=gzip.compress(jbytes(game))
    payload=dict(identity=dict(origin=origin['id'],variant='B'),attempt=1,status='completed',workerSeconds=4.5,
                 data=dict(ok=True,artifact=dict(file=name,sha256=export.sha(packed),size=len(packed)),
                           result=game['result'],selection={'selected':[]}))
    body=wrap(payload)
    a.update({'checkpoints/journal/00000001-start.json':wrap(dict(identity=payload['identity'],attempt=1,ordinal=1,limitSeconds=420)),
              'checkpoints/journal/00000001-end.json':wrap(dict({k:v for k,v in payload.items() if k!='data'},payloadSha256=export.sha(body))),
              'checkpoints/payloads/00000001.json':body,'played/'+name:packed})
    return a
def create(d,files):
    d.mkdir(mode=0o700)
    for k,b in files.items():
        p=d/k;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b);p.chmod(0o600)
    for p in d.rglob('*'):
        if p.is_dir(): p.chmod(0o700)

class CheckpointExport(unittest.TestCase):
    def test_roundtrip_exact_bytes_and_private_posix(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t); files=completed_game()
            create(p/'live',files)
            index=export.write_stage(p/'live',p/'stage',controller,1,False,'restore')
            self.assertEqual(index['completedOrigins'],1)
            self.assertEqual(index['workerSeconds'],4.5)
            self.assertEqual(export.restore_stage(p/'stage',p/'restored'),index)
            self.assertEqual(export.secure_files(p/'restored'),files)
    def test_rejects_forbidden_file_and_injected_gzip_field(self):
        x=zero();x['external-admission.json']=b'{}'
        with self.assertRaisesRegex(AssertionError,'unexpected_file'): export.verify_files(x)
        with self.assertRaisesRegex(AssertionError,'forbidden_field'): export.verify_files(completed_game(True))
    def test_rejects_tampered_bytes_and_unconfirmed_count(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);create(p/'live',zero())
            with self.assertRaisesRegex(AssertionError,'unproven_completed_count'): export.write_stage(p/'live',p/'bad',controller,1,False,'restore')
            export.write_stage(p/'live',p/'stage',controller,0,False,'restore')
            planfile=p/'stage/pilot-plan.json';planfile.write_bytes(planbytes+b' ')
            with self.assertRaisesRegex(AssertionError,'sha256sums'): export.restore_stage(p/'stage',p/'restored')
    def test_mismatched_deck_identity_and_unreferenced_artifact_rejected(self):
        x=completed_game();x['played/g2-pilot-1-b-2.json.gz']=b'{}'
        with self.assertRaisesRegex(AssertionError,'unreferenced_file'): export.verify_files(x)
        x=completed_game();k=next(k for k in x if k.endswith('.gz'));x[k]=b'bad'
        with self.assertRaisesRegex(AssertionError,'artifact_bytes'): export.verify_files(x)
if __name__=='__main__': unittest.main()
