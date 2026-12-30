'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export function DeleteAccount() {
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')

    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm }),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.')
        setBusy(false)
        return
      }

      // The account is gone, so only clear the login saved on this device.
      await createClient().auth.signOut({ scope: 'local' }).catch(() => {})
      window.location.href = '/'
    } catch {
      setError('Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  function handleOpenChange(next: boolean) {
    if (busy) return
    setOpen(next)
    setConfirm('')
    setError('')
  }

  return (
    <div className="rommana-card rounded-3xl p-6">
      <p className="font-medium text-[#2f241f]">Delete account</p>
      <p className="mt-1 text-sm text-[#4d3f38]">
        Permanently delete your account, points, rewards and history.
      </p>
      <Button
        type="button"
        variant="outline"
        className="mt-4 min-h-11 rounded-2xl border-[#620b0b]/30 text-[#620b0b]"
        onClick={() => setOpen(true)}
      >
        Delete my account
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="rounded-3xl border border-[#620b0b]/10 bg-[#fffdf9] text-[#2f241f] shadow-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl text-[#2f241f]">Delete your account?</DialogTitle>
            <DialogDescription className="text-[#4d3f38]">
              You&apos;ll lose your points and any unused rewards. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleDelete} className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="confirm-delete">Type DELETE to confirm</Label>
              <Input
                id="confirm-delete"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
              />
            </div>
            {error && (
              <p role="alert" className="text-sm font-medium text-[#620b0b]">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={busy || confirm !== 'DELETE'}
              className="min-h-11 rounded-2xl bg-[#620b0b] text-white"
            >
              {busy ? 'Deleting...' : 'Delete my account'}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-2xl"
              disabled={busy}
              onClick={() => handleOpenChange(false)}
            >
              Keep my account
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
