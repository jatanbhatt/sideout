"""Preview or apply a reviewed GitHub change to an existing Sites source checkout."""
import argparse
from pathlib import Path
import subprocess as sp
import sys

root = Path(__file__).resolve().parents[1]

def git(cwd, *args, data=None):
    return sp.run(['git', *args], cwd=cwd, input=data, stdout=sp.PIPE, check=True).stdout

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('checkout', type=Path, help='Clean, current Sideout Sites checkout')
    parser.add_argument('--base', required=True, help='Previously published GitHub tag or commit')
    parser.add_argument('--revision', default='HEAD', help='Reviewed GitHub commit')
    parser.add_argument('--apply', action='store_true', help='Apply locally after the dry run succeeds')
    args = parser.parse_args()
    target = args.checkout.resolve(strict=True)
    if target == root or target != Path(git(target, 'rev-parse', '--show-toplevel').decode().strip()).resolve():
        sys.exit('Provide the root of a separate Sites Git checkout.')
    if not (target / '.openai/hosting.json').is_file() or not (target / 'app/api/room/labels.json').is_file():
        sys.exit('Expected an existing Sideout Site with its own hosting and match configuration.')
    if git(target, 'status', '--porcelain'):
        sys.exit('The Sites checkout has uncommitted changes. Review them first.')
    base, revision = [git(root, 'rev-parse', '--verify', '--end-of-options', ref+'^{commit}').decode().strip()
                      for ref in (args.base, args.revision)]
    print('GitHub changes', base, 'to', revision, flush=True)
    files = git(root, 'diff', '--name-only', '-z', '--no-renames', base, revision, '--', 'site/').split(b'\0')
    if b'site/app/api/room/labels.json' in files or any(f.startswith(b'site/.openai/') for f in files):
        sys.exit('The change touches private checkout configuration. Reconcile it separately.')
    patch = git(root, 'diff', '--binary', '--no-renames', '--no-ext-diff', '--no-textconv', '--src-prefix=a/',
                '--dst-prefix=b/', base, revision, '--', 'site/')
    if not patch:
        print('No web changes.')
        return
    print(git(root, 'diff', '--stat', base, revision, '--', 'site/').decode(), end='')
    git(target, 'apply', '--check', '-p2', '-', data=patch)
    if args.apply:
        git(target, 'apply', '-p2', '-', data=patch)
        print('Applied locally. Review the diff, build and publish via Sites.')
    else:
        print('Patch applies cleanly. No files changed.')

if __name__ == '__main__':
    main()
