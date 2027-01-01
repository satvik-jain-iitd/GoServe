# Where this folder comes from

The logic of the 24 AI features, written and tested in the native repo. **Copied unchanged. Do not edit a file here:** change it in the native repo first, then copy again.

- Repo `satvik-jain-iitd/goserve-native`, branch `ai/brain`, commit `de5782e`, folder `packages/brain/src/`. Copied on 25 Dec 2026.
- Its tests came with it and run with ours (`npm test`; `tests/nodeTest.ts` answers for Node's runner). Two of them look at the native repo's own package files and are skipped here.
- The database files it was written for: `docs/ai-plan/sql/`, also unchanged.
- To copy again: `git -C <goserve-native> archive <commit> packages/brain/src docs/ai-plan/sql | tar x`, then replace both folders.

The app imports single files from here (`../brain/forecastMedian`), never `../brain/index`, so a page loads only what it uses.
