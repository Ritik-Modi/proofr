import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Temporary body for screens that later tasks fill in. */
export function Placeholder({ task, children }: { task: string; children: React.ReactNode }) {
  return (
    <Card className="max-w-2xl border-dashed">
      <CardHeader>
        <CardTitle>Not built yet</CardTitle>
        <CardDescription>Arrives in {task}.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">{children}</CardContent>
    </Card>
  );
}
