import { useListMessageThreads, getListMessageThreadsQueryKey, useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

const MESSAGES_ROLE_MAP: Record<string, [string, string]> = {
  teacher: ["teacher", "messages"],
  student: ["student", "messages"],
  parent: ["parent", "messages"],
};

export default function MessagesPage() {
  const { isEnabled } = useModuleVisibility();
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const { data: threads, isLoading } = useListMessageThreads({ query: { queryKey: getListMessageThreadsQueryKey() } });

  const check = MESSAGES_ROLE_MAP[me?.activeRole ?? ""];
  if (check && !isEnabled(check[0], check[1])) return <ModuleDisabledPage />;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Messages</h1>
      </div>
      
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : (
        <div className="space-y-4">
          {threads?.map((t) => (
            <Card key={t.id} className="hover:bg-accent/50 cursor-pointer transition-colors">
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-semibold">{t.subject}</h3>
                  <span className="text-xs text-muted-foreground">
                    {t.lastMessageAt ? new Date(t.lastMessageAt).toLocaleDateString() : ''}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground truncate mb-2">{t.lastSnippet || 'No messages'}</p>
                <div className="text-xs text-muted-foreground">
                  Participants: {t.participantNames.join(', ')}
                </div>
              </CardContent>
            </Card>
          ))}
          {(!threads || threads.length === 0) && (
            <div className="text-center py-12 border rounded-md bg-card text-muted-foreground">
              No messages found
            </div>
          )}
        </div>
      )}
    </div>
  );
}