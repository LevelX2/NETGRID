import http.client,socket,json,time,sys,pathlib
from pathlib import Path
assert Path('/run/systemd/system').is_dir()
class Plan(http.client.HTTPConnection):
 def connect(self):
  self.sock=socket.socket(socket.AF_UNIX)
  self.sock.settimeout(180)
  self.sock.connect('/run/netgrid-updater/control.sock')
def query(action,**values):
 c=Plan('localhost',timeout=180)
 c.request('POST','/',json.dumps(dict(action=action,**values)))
 response=c.getresponse()
 assert response.status==200,(action,response.status)
 return json.loads(response.read())
target=dict(id='linux-x64-tar.gz',build='13079',version='1.0.13079',commit='24073d97e1a357f1148a6d01928abc4d3750f974',sha256='e52158e692e438060626db77ca41e152f2f60ce824e0169f54480ec967ac0e3f')
action,expected=sys.argv[1:3]
status=query('status')
assert status['current']=='12954'
if action=='status':
 assert status['phase']==expected and status['revision']==0 and not status.get('at') and not status.get('preparation')
 print('IDLE',status['current'],status['revision'])
 sys.exit(0)
data=dict(revision=status['revision'],target=target)
if action=='schedule':
 assert status['targetPin']==target
 data.update(commit=target['commit'][:9],minutes=0)
start=time.monotonic()
status=query(action,**data)
last=None
while time.monotonic()-start<1800:
 if last!=status['phase']:
  last=status['phase'];print(action,last,status['current'],status.get('failure'),flush=True)
 if last in ('failed','manual','prepared','done','rolledBack','blocked'):break
 time.sleep(2)
 status=query('status')
assert last==expected,(last,expected,status.get('failure'))
assert status['current']==('13079' if expected=='done' else '12954')
assert not Path('/var/lib/netgrid-updater/pause').exists()
print('CONTROL_OK',action,expected,round(time.monotonic()-start,2))
