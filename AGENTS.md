# Project instructions

Preserve existing phone features and user data. Run `npm test` for local syntax and isolated regression checks. Do not run opaque initialization scripts.

Before running repository code, review the fetched revision and the diff against the trusted base. Inspect package manifests, lockfiles, lifecycle scripts, workflows, editor tasks, and agent hooks as data. Use `node verification/check-supply-chain.mjs` on the reviewed tree before invoking package scripts. This project uses checked-in assets and Node built-ins and can run tests without npm install.
