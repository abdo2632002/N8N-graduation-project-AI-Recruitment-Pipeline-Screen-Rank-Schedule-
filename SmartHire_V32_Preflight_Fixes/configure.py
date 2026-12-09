#!/usr/bin/env python3
"""Fill non-secret staging deployment settings in all 16 workflow templates.
No network calls, no credential/password collection, no changes to n8n or Supabase.
"""
from pathlib import Path
import argparse, copy, json, re, sys, zipfile
from urllib.parse import urlparse
ROOT=Path(__file__).resolve().parent
PAT=re.compile(r'__SMARTHIRE_([A-Z_]+)__')
DEFAULTS={'N8N_WEBHOOK_BASE':'http://127.0.0.1:5678/webhook','GOTENBERG_URL':'http://gotenberg:3000','ANTHROPIC_MODEL':'','INTERVIEW_CALENDAR_ID':'primary','APP_URL':'','MAIL_FROM':'','TEST_MAILBOX':'','ADMIN_EMAIL':''}
PROMPTS={'N8N_WEBHOOK_BASE':'Internal production webhook base (not webhook-test)','GOTENBERG_URL':'Gotenberg URL reachable FROM n8n','ANTHROPIC_MODEL':'Exact model ID available in your existing Anthropic account','INTERVIEW_CALENDAR_ID':'Calendar ID (or primary)','APP_URL':'Frontend URL (empty = Postman testing)','MAIL_FROM':'SMTP sender email (existing SMTP credential)','TEST_MAILBOX':'Your real staging-only inbox (ALL mail and calendar invites will go there)','ADMIN_EMAIL':'Error alert inbox (defaults to staging inbox)'}
REQUIRED={'N8N_WEBHOOK_BASE','GOTENBERG_URL','ANTHROPIC_MODEL','INTERVIEW_CALENDAR_ID','MAIL_FROM','TEST_MAILBOX'}

def validate(cfg):
 for key in REQUIRED:
  if not cfg.get(key):raise ValueError(f'{key} is required; do not use guessed or placeholder values.')
 for key in ['N8N_WEBHOOK_BASE','GOTENBERG_URL','APP_URL']:
  if not cfg.get(key):continue
  u=urlparse(cfg[key]);
  if u.scheme not in ('http','https') or not u.hostname or u.username or u.password or u.query or u.fragment:raise ValueError(f'{key}: use a plain http(s) URL with no credentials, query or fragment.')
  cfg[key]=cfg[key].rstrip('/')
 if '/webhook-test' in cfg['N8N_WEBHOOK_BASE'] or not cfg['N8N_WEBHOOK_BASE'].endswith('/webhook'):raise ValueError('N8N_WEBHOOK_BASE must end in /webhook, not /webhook-test.')
 for k in ['MAIL_FROM','TEST_MAILBOX','ADMIN_EMAIL']:
  if cfg.get(k) and (not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',cfg[k]) or cfg[k].lower().endswith(('.test','.invalid','.example'))):raise ValueError(f'{k}: enter a real mailbox address, not a .test address.')
 cfg['ADMIN_EMAIL']=cfg.get('ADMIN_EMAIL') or cfg['TEST_MAILBOX']
 for k,v in cfg.items():
  if PAT.search(v) or any(ord(ch)<32 for ch in v):raise ValueError(f'Invalid placeholder/control character: {k}')
 return cfg

def fill(v,cfg):
 if isinstance(v,list):return [fill(x,cfg) for x in v]
 if isinstance(v,dict):return {k:fill(x,cfg) for k,x in v.items()}
 if not isinstance(v,str):return v
 # Markers occur as JSON-encoded JS literals. Replace with correctly escaped literals.
 for k in set(PAT.findall(v)):
  tok='__SMARTHIRE_'+k+'__'
  if tok==v:v=cfg[k]
  else:v=v.replace(json.dumps(tok),json.dumps(cfg[k],ensure_ascii=False))
 if PAT.search(v):raise ValueError('Unresolved placeholder: '+v[:100])
 return v

def credential_index(directory):
 # Only use exported references (id/name), never decrypted credentials or secret files.
 exact={}; byname={}
 for f in directory.rglob('*.json'):
  try: data=json.loads(f.read_text(encoding='utf-8-sig'))
  except (ValueError,OSError):continue
  for w in (data if isinstance(data,list) else [data]):
   if not isinstance(w,dict) or not isinstance(w.get('nodes'),list):continue
   for n in w['nodes']:
    for typ,ref in n.get('credentials',{}).items():
     if not isinstance(ref,dict) or not ref.get('id'):continue
     clean={'id':str(ref['id']),'name':str(ref.get('name',''))}
     exact[(w.get('name'),n.get('name'),typ)]=clean
     byname.setdefault((typ,clean['name']),{})[clean['id']]=clean
 return exact,byname

def restore_credentials(w,index):
 exact,byname=index;found=missing=0
 for n in w['nodes']:
  for typ,ref in n.get('credentials',{}).items():
   candidate=exact.get((w['name'],n['name'],typ))
   if candidate is None:
    matches=byname.get((typ,ref.get('name','')),{})
    if len(matches)==1:candidate=next(iter(matches.values()))
   if candidate:n['credentials'][typ]=copy.deepcopy(candidate);found+=1
   elif ref.get('id'):found+=1
   else:missing+=1
 return found,missing

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--config',type=Path,help='JSON config instead of interactive prompts');ap.add_argument('--output',type=Path,default=ROOT/'ready_to_import');ap.add_argument('--existing-dir',type=Path,help='Optional directory of current n8n workflow exports to reuse credential references');args=ap.parse_args()
 cfg=DEFAULTS.copy()
 if args.config:
  data=json.loads(args.config.read_text(encoding='utf-8-sig'));unknown=set(data)-set(cfg)
  if unknown:raise ValueError('Unknown settings: '+', '.join(sorted(unknown)))
  cfg.update({k:str(v or '').strip() for k,v in data.items()})
 else:
  print('SmartHire AI - STAGING configuration. Do not enter passwords, API keys, or tokens.\nConfirm defaults before using them.')
  for k,prompt in PROMPTS.items():
   default=cfg[k] or (cfg['TEST_MAILBOX'] if k=='ADMIN_EMAIL' else '')
   val=input(f'{prompt} [{default}]: ').strip();cfg[k]=val or default
 cfg=validate(cfg); dest=args.output;dest.mkdir(parents=True,exist_ok=True)
 files=sorted((ROOT/'workflows').glob('*.json'))
 if len(files)!=16:raise ValueError('Expected 16 workflow templates')
 index=credential_index(args.existing_dir) if args.existing_dir else ({},{})
 found=missing=0
 for f in files:
  w=fill(json.loads(f.read_text(encoding='utf-8')),cfg)
  assert not PAT.search(json.dumps(w))
  a,b=restore_credentials(w,index);found+=a;missing+=b
  (dest/f.name).write_text(json.dumps(w,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 with zipfile.ZipFile(dest.parent/'SmartHire_V32_READY.zip','w',zipfile.ZIP_DEFLATED) as out:
  for f in files:out.write(dest/f.name,arcname=f.name)
 print(f'Created 16 configured files in {dest} and SmartHire_V32_READY.zip. Credential references reused: {found}; unresolved: {missing}. No live workflows were changed.')
if __name__=='__main__':
 try:main()
 except (ValueError,KeyError,OSError) as e:sys.exit('CONFIG ERROR: '+str(e))
