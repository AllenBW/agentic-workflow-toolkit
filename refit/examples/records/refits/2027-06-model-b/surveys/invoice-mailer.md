# invoice-mailer, surveyed by model-b (made up)

1. **Where it stands:** a small, working service at commit 4f1c2ab.
2. **Leave alone:** the test suite. It is fast, and it fails when it should.
3. **Improvements:**
   - **MAIL3:** A restart never sends the same invoice twice. Medium, risk medium. Proven by: restart it halfway through a batch.
   - **MAIL4:** Invoices get a template that screen readers can follow. Small, risk low. Proven by: read one aloud with a screen reader.
4. **What earlier work missed:** see each proposal's origin in the decisions file.
5. **Not checked:** anything that needs a real customer account.
