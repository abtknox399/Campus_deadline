// Apply only the OTP settings to the intended hosted project.
// Run locally with Node 20+ and a Supabase management access token in the environment.
// Default mode is a preview; use --apply to make changes.
import {readFile} from 'node:fs/promises';
const config=JSON.parse(await readFile(new URL('../supabase/otp-auth-config.json',import.meta.url),'utf8'));
const ref='sqchdcnnwjifoparptbb';
if(!process.argv.includes('--apply')){console.log('Preview for project '+ref+': '+Object.keys(config).join(', '));console.log('Run with --apply to update these settings. SMTP is not included.');process.exit(0)}
const token=process.env.SUPABASE_ACCESS_TOKEN;
if(!token)throw Error('Set SUPABASE_ACCESS_TOKEN locally; do not commit it.');
const url='https://api.supabase.com/v1/projects/'+ref+'/config/auth';
const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
const current=await fetch(url,{headers,signal:AbortSignal.timeout(15000)});
if(!current.ok)throw Error('Cannot read hosted auth configuration: HTTP '+current.status);
const patch=await fetch(url,{method:'PATCH',headers,body:JSON.stringify(config),signal:AbortSignal.timeout(15000)});
if(!patch.ok)throw Error('Auth update failed: HTTP '+patch.status);
const check=await fetch(url,{headers,signal:AbortSignal.timeout(15000)});
if(!check.ok)throw Error('Update returned success but verification failed: HTTP '+check.status);
const actual=await check.json();
const mismatches=Object.keys(config).filter(key=>actual[key]!==config[key]);
if(mismatches.length)throw Error('Verification mismatch: '+mismatches.join(', '));
console.log('Verified OTP configuration for '+ref+'. Configure SMTP separately and test delivery.');
