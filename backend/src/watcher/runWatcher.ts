import { runRuleSourceCheck } from './ruleWatcher.js';

runRuleSourceCheck()
  .then((res) => {
    console.log(`Checked official Indian tax portals at ${res.checkedAt}:`);
    for (const evt of res.events) {
      console.log(`  [${evt.status}] ${evt.sourceName} ${evt.note ? `— ${evt.note}` : ''}`);
    }
    if (res.prDraftPath) {
      console.log(`\nPR draft created: ${res.prDraftPath}`);
    }
  })
  .catch((err) => {
    console.error('Rule watcher failed:', err);
    process.exit(1);
  });
