# Backups

Store project and user-data backups in this folder, for example:

```powershell
$stamp = Get-Date -Format 'yyyy-MM-dd-HHmm'
New-Item -ItemType Directory -Force "backups\storage-$stamp" | Out-Null
Copy-Item "storage\*" "backups\storage-$stamp\" -Recurse
```

Guidelines (from AGENTS.md):

- Never overwrite user datasets without approval.
- Never delete project files or user data without approval.
- Never delete an existing Ollama model without approval.
- Keep backups inside `C:\English LLM\backups\`.
