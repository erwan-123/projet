import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowDownLeft, ArrowUpRight, Pencil, Plus, ReceiptText, Trash2, TrendingUp, Wallet, X } from "lucide-react";
import { agricultureApi, asList, asRecord, numeric, text, type ApiRecord } from "../../api/agri.api.js";
import { EmptyState, ErrorState, LoadingState, PageHeading, formatCFA, getErrorMessage } from "../../components/app/ui.js";

type OperationKind = "recette" | "depense";

function entryId(entry: ApiRecord) {
  return text(entry.id, text(entry._id));
}

export function FinancesPage() {
  const [income, setIncome] = useState<ApiRecord[]>([]);
  const [expenses, setExpenses] = useState<ApiRecord[]>([]);
  const [balance, setBalance] = useState<ApiRecord>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<OperationKind>("recette");
  const [selectedOperation, setSelectedOperation] = useState<{ entry: ApiRecord; kind: OperationKind } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [incomeResult, expenseResult, balanceResult] = await Promise.all([
        agricultureApi.listIncome({ page: 1, limit: 50 }),
        agricultureApi.listExpenses({ page: 1, limit: 50 }),
        agricultureApi.getBalance(),
      ]);
      setIncome(asList(incomeResult, ["recettes", "items", "results"]));
      setExpenses(asList(expenseResult, ["depenses", "dépenses", "items", "results"]));
      setBalance(asRecord(balanceResult));
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const totals = useMemo(() => {
    const incomeTotal = numeric(balance.totalRecettes) || income.reduce((sum, item) => sum + numeric(item.montant), 0);
    const expenseTotal = numeric(balance.totalDepenses) || expenses.reduce((sum, item) => sum + numeric(item.montant), 0);
    return {
      income: incomeTotal,
      expense: expenseTotal,
      net: typeof balance.soldeNet === "number" ? balance.soldeNet : incomeTotal - expenseTotal,
    };
  }, [balance, expenses, income]);

  async function addOperation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const input = {
      libelle: String(formData.get("libelle") || "").trim(),
      montant: Number(formData.get("montant")),
      categorie: String(formData.get("categorie") || ""),
      description: String(formData.get("description") || "").trim() || undefined,
      date: new Date(`${String(formData.get("date"))}T12:00:00`).toISOString(),
    };
    setSaving(true);
    setError("");
    try {
      if (selectedOperation) {
        const id = entryId(selectedOperation.entry);
        if (!id) throw new Error("Cette opération ne possède pas d’identifiant modifiable.");
        if (kind === "recette") await agricultureApi.updateIncome(id, input);
        else await agricultureApi.updateExpense(id, input);
      } else if (kind === "recette") {
        await agricultureApi.createIncome(input);
      } else {
        await agricultureApi.createExpense(input);
      }
      setSelectedOperation(null);
      setModalOpen(false);
      await reload();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function removeOperation(item: ApiRecord, type: OperationKind) {
    const id = entryId(item);
    if (!id || !window.confirm("Supprimer cette opération ?")) return;
    setDeletingId(id);
    setError("");
    try {
      if (type === "recette") await agricultureApi.deleteIncome(id);
      else await agricultureApi.deleteExpense(id);
      await reload();
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    } finally {
      setDeletingId("");
    }
  }

  const transactions = [
    ...income.map((entry) => ({ entry, operationKind: "recette" as const })),
    ...expenses.map((entry) => ({ entry, operationKind: "depense" as const })),
  ].sort((a, b) => new Date(text(b.entry.date, text(b.entry.createdAt))).getTime() - new Date(text(a.entry.date, text(a.entry.createdAt))).getTime());
  const maxTotal = Math.max(totals.income, totals.expense, 1);

  return (
    <section className="page-enter">
      <PageHeading title="Vos chiffres, en toute clarté." subtitle="Gardez une longueur d’avance sur votre exploitation."
        action={<button className="button button-primary" onClick={() => { setKind("recette"); setSelectedOperation(null); setModalOpen(true); }}><Plus size={17} /> Ajouter une opération</button>} />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {loading ? <LoadingState label="Chargement de vos finances…" /> : <>
        <div className="eyebrow section-eyebrow">VUE D’ENSEMBLE</div>
        <div className="finance-stat-grid">
          <article className="stat-card"><div className="stat-label"><span>Recettes</span><ArrowDownLeft size={18} /></div><strong>{formatCFA(totals.income)}</strong><small>Revenus enregistrés</small></article>
          <article className="stat-card expense-stat"><div className="stat-label"><span>Dépenses</span><ArrowUpRight size={18} /></div><strong>{formatCFA(totals.expense)}</strong><small>Charges enregistrées</small></article>
          <article className="stat-card net-stat"><div className="stat-label"><span>Solde net</span><Wallet size={18} /></div><strong>{formatCFA(totals.net)}</strong><small>{totals.net >= 0 ? "Votre activité est bénéficiaire" : "Vos dépenses dépassent vos recettes"}</small></article>
        </div>
        <div className="finance-overview-grid">
          <section className="panel finance-chart">
            <div className="panel-heading"><div><h2>Recettes & dépenses</h2><p>Comparatif sur la période disponible</p></div><TrendingUp size={20} /></div>
            <div className="comparison-bars">
              <div className="bar-row"><span>Recettes</span><div className="bar-track"><i className="bar-income" style={{ width: `${(totals.income / maxTotal) * 100}%` }} /></div><strong>{formatCFA(totals.income)}</strong></div>
              <div className="bar-row"><span>Dépenses</span><div className="bar-track"><i className="bar-expense" style={{ width: `${(totals.expense / maxTotal) * 100}%` }} /></div><strong>{formatCFA(totals.expense)}</strong></div>
            </div>
          </section>
          <section className="panel budget-card"><span className="eyebrow">VOTRE BILAN</span><h2>{totals.net >= 0 ? "Une activité positive" : "Gardez le cap"}</h2><strong>{formatCFA(totals.net)}</strong><p>Solde calculé à partir de vos recettes et dépenses renseignées.</p></section>
        </div>
        <section className="panel transactions-panel">
          <div className="panel-heading"><div><h2>Dernières opérations</h2><p>Vos mouvements financiers enregistrés</p></div><ReceiptText size={20} /></div>
          {transactions.length === 0 ?           <EmptyState title="Tout commence par une première opération." description="Ajoutez une recette ou une dépense pour suivre votre activité." action={<button className="button button-primary" onClick={() => { setSelectedOperation(null); setModalOpen(true); }}><Plus size={16} /> Ajouter une opération</button>} /> :
            <div className="table-scroll"><table><thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th>Montant</th><th aria-label="Actions" /></tr></thead><tbody>
              {transactions.map((entry, index) => {
                const type = entry.operationKind;
                const operation = entry.entry;
                const id = entryId(operation) || `${type}-${index}`;
                const dateValue = text(operation.date, text(operation.createdAt));
                return <tr key={id}><td>{dateValue ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(dateValue)) : "—"}</td><td className="transaction-title">{text(operation.libelle, "Opération")}</td><td>{text(operation.categorie, type === "recette" ? "Recette" : "Dépense")}</td><td className={type === "recette" ? "amount-positive" : "amount-negative"}>{type === "recette" ? "+" : "−"} {formatCFA(numeric(operation.montant))}</td><td className="operation-actions"><button className="icon-button" aria-label="Modifier l’opération" onClick={() => { setSelectedOperation({ entry: operation, kind: type }); setKind(type); setModalOpen(true); }}><Pencil size={15} /></button><button className="icon-button danger-action" aria-label="Supprimer l’opération" disabled={deletingId === id} onClick={() => void removeOperation(operation, type)}><Trash2 size={16} /></button></td></tr>;
              })}
            </tbody></table></div>}
        </section>
      </>}
      {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setModalOpen(false); setSelectedOperation(null); } }}>
        <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="operation-modal-title">
          <div className="modal-heading"><div><span className="eyebrow">SUIVI FINANCIER</span><h2 id="operation-modal-title">{selectedOperation ? "Modifier l’opération" : "Ajouter une opération"}</h2></div><button className="icon-button" onClick={() => { setModalOpen(false); setSelectedOperation(null); }} aria-label="Fermer"><X size={19} /></button></div>
          {!selectedOperation && <div className="segmented-control"><button className={kind === "recette" ? "selected" : ""} type="button" onClick={() => setKind("recette")}>Recette</button><button className={kind === "depense" ? "selected" : ""} type="button" onClick={() => setKind("depense")}>Dépense</button></div>}
          <form className="stack-form" onSubmit={(event) => void addOperation(event)}>
            <label className="form-field">Libellé *
              <input name="libelle" required maxLength={120} defaultValue={text(selectedOperation?.entry.libelle)} placeholder={kind === "recette" ? "Ex. Vente de maïs" : "Ex. Achat de semences"} />
            </label>
            <label className="form-field">Montant (FCFA) *
              <input name="montant" type="number" min="1" step="1" required defaultValue={selectedOperation ? numeric(selectedOperation.entry.montant) : ""} placeholder="25000" />
            </label>
            <label className="form-field">Catégorie
              <input name="categorie" defaultValue={text(selectedOperation?.entry.categorie)} placeholder={kind === "recette" ? "vente_recolte" : "intrants"} />
            </label>
            <label className="form-field">Date
              <input name="date" type="date" defaultValue={text(selectedOperation?.entry.date, text(selectedOperation?.entry.createdAt)).slice(0, 10) || new Date().toISOString().slice(0, 10)} />
            </label>
            <label className="form-field">Note (facultatif)
              <textarea name="description" rows={3} defaultValue={text(selectedOperation?.entry.description)} placeholder="Détaillez cette opération…" />
            </label>
            <button type="submit" className="button button-primary button-full" disabled={saving}>{saving ? "Enregistrement…" : selectedOperation ? "Enregistrer les modifications" : "Enregistrer l’opération"}</button>
          </form>
        </section>
      </div>}
    </section>
  );
}js
