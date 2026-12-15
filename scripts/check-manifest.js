// Checks manifest.yml with Atlassian's own validator (the one `forge lint` and `forge deploy` use), without a login.
import manifest from '@forge/manifest';

const result = await manifest.validate(false, 'manifest.yml');
if (!result.success) {
  console.error(`✗ manifest.yml:\n${(result.errors ?? []).map((e) => `  - ${e.message}`).join('\n')}`);
  process.exit(1);
}
console.log('✓ manifest.yml');
