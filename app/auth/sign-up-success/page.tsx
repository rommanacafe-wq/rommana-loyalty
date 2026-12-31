import Link from 'next/link'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { RommanaRound } from '@/components/rommana-round'

// Only shown if email confirmation is switched on in Supabase.
export default function SignUpSuccessPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary/30 px-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="mx-auto mb-4 rounded-xl bg-[#620B0B] p-2 shadow-sm">
            <RommanaRound size={80} variant="bare" />
          </div>
          <CardTitle className="text-2xl">Welcome to Rommana Rewards!</CardTitle>
          <CardDescription>Your first 10 points are waiting.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            If we sent you an email, open it to confirm your account. Then sign in and show your
            member card at the café.
          </p>
        </CardContent>
        <CardFooter>
          <Button asChild className="w-full">
            <Link href="/auth/login">Sign In</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
