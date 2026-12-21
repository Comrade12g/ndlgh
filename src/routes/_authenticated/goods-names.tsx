import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ops/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { getErrorMessage } from "@/lib/errors";
import { useGoodsNames } from "@/lib/stock-data";

export const Route = createFileRoute("/_authenticated/goods-names")({
  head: () => ({
    meta: [
      { title: "Goods name list | NDL Ops" },
      { name: "description", content: "Chinese to English goods names used when receiving cargo." },
      { property: "og:title", content: "Goods name list | NDL Ops" },
      { property: "og:description", content: "Chinese to English goods names used when receiving cargo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GoodsNamesPage,
});

function GoodsNamesPage() {
  const qc = useQueryClient();
  const names = useGoodsNames();
  const [editing, setEditing] = useState<string | null>(null);
  const [zh, setZh] = useState("");
  const [en, setEn] = useState("");
  const [filter, setFilter] = useState("");
  const reset = () => {
    setEditing(null);
    setZh("");
    setEn("");
  };
  const done = () => {
    reset();
    qc.invalidateQueries({ queryKey: ["goods-names"] });
  };
  const fail = (e: unknown) => {
    const code = (e as { code?: string } | null)?.code;
    toast.error(code === "23505" ? "That Chinese name is already in the list." : getErrorMessage(e));
  };

  const save = useMutation({
    mutationFn: async () => {
      const row = { name_zh: zh.trim(), name_en: en.trim() };
      if (!row.name_zh || !row.name_en) throw new Error("Enter both the Chinese and the English name.");
      const { error } = editing
        ? await supabase.from("goods_names").update(row).eq("id", editing)
        : await supabase.from("goods_names").insert(row);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saved");
      done();
    },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("goods_names").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: done,
    onError: fail,
  });

  const t = filter.trim().toLowerCase();
  const rows = (names.data ?? []).filter((r) => !t || r.name_zh.toLowerCase().includes(t) || r.name_en.toLowerCase().includes(t));

  return (
    <div className="p-6 md:p-8">
      <PageHeader
        eyebrow="Warehouse"
        title="Goods name list"
        description="Chinese goods names and their English names. When staff type a name while receiving cargo, the matching English name is offered."
      />
      <Card className="mb-4 p-4">
        <form
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid gap-1">
            <Label htmlFor="gn-zh">Chinese name</Label>
            <Input id="gn-zh" lang="zh" value={zh} onChange={(e) => setZh(e.target.value)} placeholder="鞋子" />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="gn-en">English name</Label>
            <Input id="gn-en" value={en} onChange={(e) => setEn(e.target.value)} placeholder="Shoes" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={save.isPending} className="bg-brand-orange hover:bg-brand-orange/90">
              {editing ? "Save change" : "Add name"}
            </Button>
            {editing && <Button type="button" variant="outline" onClick={reset}>Cancel</Button>}
          </div>
        </form>
      </Card>

      <Input aria-label="Search names" className="mb-3 max-w-sm" placeholder="Search names" value={filter} onChange={(e) => setFilter(e.target.value)} />

      {names.isError ? (
        <p role="alert" className="text-sm text-destructive">The list could not be loaded. Please refresh the page.</p>
      ) : rows.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {names.isLoading ? "Loading…" : "No names yet. Add the goods you receive most often."}
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2 text-left font-semibold">Chinese name</th>
                <th className="px-2 py-2 text-left font-semibold">English name</th>
                <th className="px-2 py-2 text-left font-semibold">Updated</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="px-4 py-2" lang="zh">{r.name_zh}</td>
                  <td className="px-2 py-2">{r.name_en}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground">{new Date(r.updated_at).toLocaleDateString("en-GB")}</td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${r.name_en}`}
                      onClick={() => {
                        setEditing(r.id);
                        setZh(r.name_zh);
                        setEn(r.name_en);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Delete ${r.name_en}`} disabled={remove.isPending} onClick={() => remove.mutate(r.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
