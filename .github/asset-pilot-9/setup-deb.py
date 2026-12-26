from pathlib import Path
import pexpect,os
assert Path('/run/systemd/system').is_dir() and os.getuid()==0
password=Path('/root/pilot-password').read_text().strip()
child=pexpect.spawn('/usr/bin/netgrid',['setup'],timeout=420,encoding='utf-8',echo=False)
# Never forward the terminal transcript. It may contain synthetic credentials.
for prompt,answer in [('Sprache / Language / Langue','2'),('Domain or HTTPS address:','pilot.example'),('Web port on 127.0.0.1','19124'),('Game server port on 127.0.0.1','19125'),('blank = no email:',''),('Administrator username:','testadmin'),('Display name:','TestAdmin'),('Password:',password),('Repeat password:',password)]:
 if child.expect_exact([prompt,pexpect.EOF,pexpect.TIMEOUT])!=0:raise RuntimeError('setup failed before '+prompt)
 print("PROMPT",prompt)
 child.sendline(answer)
if child.expect_exact([pexpect.EOF,pexpect.TIMEOUT])!=0:raise RuntimeError('setup timeout')
child.close()
if child.exitstatus!=0:
 print("SETUP_ERROR",child.exitstatus,child.signalstatus)
 raise RuntimeError("setup failed")
print('SETUP_OK')
