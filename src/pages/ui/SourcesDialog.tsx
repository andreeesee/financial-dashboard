import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../lib/shadcn/dialog'
import { Button } from '../../lib/shadcn/button'
import { Input } from '../../lib/shadcn/input'
import { Label } from '../../lib/shadcn/label'
import { Plus, Trash2, Check, Copy, PlugZap, Code2, Pencil, X } from 'lucide-react'

export type SheetSource = {
  id: string
  name: string
  webappUrl: string
  createdAt?: string
}

function randomToken(): string {
  const arr = new Uint8Array(16)
  crypto.getRandomValues(arr)
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
}

function buildAppsScript(token: string): string {
  return `const CC_API_SECRET_TOKEN = '${token}';

function doGet(e) {
  if (!e || !e.parameter || e.parameter.token !== CC_API_SECRET_TOKEN) {
    return ContentService.createTextOutput(JSON.stringify({ error: 'Unauthorized' }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Tracker');
  const values = sheet.getDataRange().getDisplayValues();
  if (!values.length) {
    return ContentService.createTextOutput('[]').setMimeType(ContentService.MimeType.JSON);
  }
  const headers = values[0];
  const rows = values.slice(1)
    .filter(r => r.some(cell => String(cell).trim() !== ''))
    .map(r => {
      const obj = {};
      headers.forEach((h, i) => { obj[h] = r[i] ?? ''; });
      return obj;
    });
  return ContentService.createTextOutput(JSON.stringify({ rows }))
    .setMimeType(ContentService.MimeType.JSON);
}`
}

export default function SourcesDialog({
  open,
  onOpenChange,
  sheets,
  activeSheetId,
  onSelectSheet,
  onChanged,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  sheets: SheetSource[]
  activeSheetId: string
  onSelectSheet: (id: string) => void
  onChanged: (selectId?: string) => Promise<void>
}) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [webappUrl, setWebappUrl] = useState('')
  const [webappToken, setWebappToken] = useState(() => randomToken())
  const [showScript, setShowScript] = useState(false)
  const [copied, setCopied] = useState(false)
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function handleTest() {
    if (!webappUrl.trim()) return
    setTesting(true)
    setStatusMsg(null)
    try {
      const res = await fetch('/api/sheets/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webappUrl: webappUrl.trim(), webappToken: webappToken.trim() }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || `HTTP ${res.status}`)
      setStatusMsg({ ok: true, text: `Connected! Found ${d.rowCount} rows in Tracker.` })
    } catch (e) {
      setStatusMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setTesting(false)
    }
  }

  function startEdit(sh: SheetSource) {
    setEditingId(sh.id)
    setName(sh.name)
    setWebappUrl(sh.webappUrl)
    setWebappToken('')
    setStatusMsg(null)
  }

  function cancelEdit() {
    setEditingId(null)
    setName('')
    setWebappUrl('')
    setWebappToken(randomToken())
    setStatusMsg(null)
  }

  async function handleAdd() {
    if (!name.trim() || !webappUrl.trim()) return
    setSaving(true)
    setStatusMsg(null)
    try {
      const res = await fetch('/api/sheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: name.trim(),
          webappUrl: webappUrl.trim(),
          webappToken: webappToken.trim(),
        }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || `HTTP ${res.status}`)
      const wasEdit = Boolean(editingId)
      setEditingId(null)
      setName('')
      setWebappUrl('')
      setWebappToken(randomToken())
      setStatusMsg({ ok: true, text: wasEdit ? 'Sheet source updated!' : 'Sheet source saved!' })
      await onChanged(d.id)
    } catch (e) {
      setStatusMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    setStatusMsg(null)
    try {
      const res = await fetch(`/api/sheets/${encodeURIComponent(id)}`, { method: 'DELETE' })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || `HTTP ${res.status}`)
      await onChanged()
    } catch (e) {
      setStatusMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    }
  }

  function copyScript() {
    navigator.clipboard.writeText(buildAppsScript(webappToken))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Google Sheet Sources</DialogTitle>
          <DialogDescription>
            Switch between or add multiple Google Sheets (same Tracker format). Paid statuses stay separate per sheet.
          </DialogDescription>
        </DialogHeader>

        {/* Existing sources */}
        <div className="space-y-2">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">Connected Sheets ({sheets.length})</Label>
          <div className="space-y-1.5">
            {sheets.map((sh) => {
              const active = sh.id === activeSheetId
              return (
                <div
                  key={sh.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
                    active ? 'border-primary bg-primary/5' : 'border-border bg-muted/30'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSheet(sh.id)
                      onOpenChange(false)
                    }}
                    className="flex-1 text-left min-w-0"
                  >
                    <p className="font-semibold truncate flex items-center gap-1.5">
                      {sh.name}
                      {active && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/15 text-primary font-medium">
                          Active
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate font-mono">{sh.webappUrl}</p>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(sh)}
                      title="Edit source"
                      className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {sheets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDelete(sh.id)}
                        title="Remove source"
                        className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Add / Edit source */}
        <div className="space-y-3 pt-3 border-t border-border">
          <div className="flex items-center justify-between">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">
              {editingId ? 'Edit Sheet Source' : 'Add Another Sheet'}
            </Label>
            <div className="flex items-center gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel edit
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowScript((v) => !v)}
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                <Code2 className="w-3.5 h-3.5" />
                {showScript ? 'Hide Apps Script' : 'Show Apps Script'}
              </button>
            </div>
          </div>

          {showScript && (
            <div className="rounded-lg border border-border bg-muted/40 p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">
                  In your new Sheet → Extensions → Apps Script → add <code className="font-mono">api.gs</code> → Deploy as Web App (Anyone):
                </span>
                <Button type="button" size="sm" variant="outline" onClick={copyScript} className="h-7 px-2 gap-1 text-[11px]">
                  {copied ? <Check className="w-3 h-3 text-teal-500" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <pre className="text-[10px] font-mono overflow-x-auto max-h-36 p-2 rounded bg-background border border-border">
                {buildAppsScript(webappToken)}
              </pre>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="sh-name">Display Name</Label>
            <Input
              id="sh-name"
              placeholder="e.g. Business Cards / Spouse Tracker"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sh-url">Apps Script Web App URL</Label>
            <Input
              id="sh-url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={webappUrl}
              onChange={(e) => setWebappUrl(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sh-tok">
              Secret Token {editingId && <span className="text-[11px] font-normal text-muted-foreground">(leave blank to keep existing)</span>}
            </Label>
            <Input
              id="sh-tok"
              value={webappToken}
              placeholder={editingId ? 'Unchanged' : ''}
              onChange={(e) => setWebappToken(e.target.value)}
              className="font-mono text-xs"
            />
          </div>

          {statusMsg && (
            <p className={`text-xs font-medium ${statusMsg.ok ? 'text-teal-500' : 'text-destructive'}`}>
              {statusMsg.text}
            </p>
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTest}
              disabled={testing || !webappUrl.trim()}
              className="gap-1.5"
            >
              <PlugZap className="w-3.5 h-3.5" />
              {testing ? 'Testing…' : 'Test Connection'}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleAdd}
              disabled={saving || !name.trim() || !webappUrl.trim()}
              className="gap-1.5 ml-auto"
            >
              {editingId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add & Switch'}
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
