# Follow-ups

Every follow-up that is not in a story goes here. Never delete a row; mark it done.

| Date | Follow-up | Why it is open | Owner | Status |
|---|---|---|---|---|
| 2026-12-01 | `scripts/test_push_trigger.py` PushTrigger: `test_the_job_asks_the_edge_function_once_with_the_secret_and_the_order` and `test_with_no_secret_in_the_vault_the_status_still_changes_and_nothing_is_asked` fail on goserve-dev. | The dev vault already holds push_notify_url and push_notify_secret, so creating them in the test hits `secrets_name_idx`, and the "no secret" test sees a secret. Not from the #1858 change. Fix later: make the tests replace or ignore the existing vault secrets. | coder | open |
