import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const directory = fileURLToPath(new URL('../api-patches/', import.meta.url));
const [repoArgument, mode = '--check'] = process.argv.slice(2);
if (!repoArgument || !['--check', '--apply'].includes(mode)) {
 console.error('Usage: node scripts/apply-api-patches.mjs /path/to/Digital-Signage-Orion [--check|--apply]'); process.exit(1);
}
const repo=path.resolve(repoArgument);
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();
try {
 const manifest=JSON.parse(readFileSync(path.join(directory,'manifest.json'),'utf8'));
 if(git('rev-parse','HEAD')!==manifest.baseCommit)throw new Error(`Expected API base ${manifest.baseCommit}. Review/rebase the patches for any other revision.`);
 if(git('status','--porcelain'))throw new Error('The API working tree must be clean. Preserve existing changes before applying these patches.');
 const files=manifest.patches.map(patch=>{
  const filename=path.join(directory,patch.file);
  if(createHash('sha256').update(readFileSync(filename)).digest('hex')!==patch.sha256)throw new Error(`Patch checksum mismatch: ${patch.file}`);
  return filename;
 });
 git('apply','--check','--whitespace=error-all',...files);
 if(mode==='--apply') { git('apply',...files); console.log('Applied both patches. Review changes, generate Prisma, run tests and deploy through the existing API pipeline. No database migration was executed.'); }
 else console.log('Both patches apply cleanly; no files were changed.');
} catch(error) {console.error(error.message);process.exitCode=1;}
