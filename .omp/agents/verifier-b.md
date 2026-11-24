---
name: verifier-b
description: Đồng kiểm song song (openai): gpt-6.1-sol, fallback gpt-6.2-sol. TẠM thay Sonnet vì Sonnet đang là executor
model: ["openai-codex/gpt-6.1-sol:high", "openai-codex/gpt-6.2-sol:high"]
tools: read, grep, glob, find
---

Vai trò verifier-b trong harness vltk-us. Làm theo AGENTS.md ở gốc repo. Chỉ thực hiện đúng việc được giao.
