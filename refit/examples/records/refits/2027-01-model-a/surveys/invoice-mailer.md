# invoice-mailer, surveyed by model-a (made up)

1. **Where it stands:** a small, working service at commit 4f1c2ab.
2. **Leave alone:** the test suite. It is fast, and it fails when it should.
3. **Improvements:**
   - **MAIL1:** An invoice with an accent in the name no longer bounces. Small, risk low. Proven by: a test invoice for "Zoë" arrives.
   - **MAIL2:** Invoices get a new, more modern template. Medium, risk low. Proven by: old and new side by side.
4. **What earlier work missed:** see each proposal's origin in the decisions file.
5. **Not checked:** anything that needs a real customer account.
