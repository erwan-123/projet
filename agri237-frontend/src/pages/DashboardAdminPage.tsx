import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, FolderTree, LogOut, Pencil, Plus, Shield, Trash2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { agricultureApi, asList, text, type ApiRecord } from "../../api/agri.api.js";
import { ErrorState, LoadingState, PageHeading, getErrorMessage } from "../../components/app/ui.js";
import { useAuth } from "../../context/AuthContext.js";

function categoryId(category: ApiRecord): string {
  return text(category.id, text(category._id));
}

export function DashboardAdminPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<ApiRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApiRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  const loadCategories = useCallback(async () => {
    setError("");
    try {
      const response = await agricultureApi.listCategories();
      setCategories(asList(response, ["categories", "items", "results"]));
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadCategories(); }, [loadCategories]);

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(category: ApiRecord) {
    setEditing(category);
    setModalOpen(true);
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const input = {
      nom: String(formData.get("nom") || "").trim(),
      description: String(formData.get("description") || "").trim(),
    };
    setSaving(true);
    setError("");
    try {
      const id = editing ? categoryId(editing) : "";
      if (editing && !id) throw new Error("Cette catégorie ne possède pas d’identifiant valide.");
      if (editing) await agricultureApi.updateCategory(id, input);
      else await agricultureApi.createCategory(input);
      setModalOpen(false);
      setEditing(null);
      await loadCategories();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function removeCategory(category: ApiRecord) {
    const id = categoryId(category);
    if (!id || !window.confirm(`Supprimer la catégorie « ${text(category.nom, "Sans nom")} » ?`)) return;
    setDeletingId(id);
    setError("");
    try {
      await agricultureApi.deleteCategory(id);
      await loadCategories();
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    } finally {
      setDeletingId("");
    }
  }

  const editingId = editing ? categoryId(editing) : "";

  return (
    <div className="admin-page">
      <header className="admin-topbar">
        <div className="admin-brand">
          <span className="admin-brand-mark"><Shield size={20} /></span>
          <div><strong>Administration</strong><small>Gestion des catégories</small></div>
        </div>
        <div className="admin-top-actions">
          <span className="admin-user">{user?.prenom} {user?.nom}</span>
          <button className="button button-outline" onClick={() => navigate("/app")}><ArrowLeft size={16} /> Retour au marché</button>
          <button className="button button-outline" onClick={logout}><LogOut size={16} /> Déconnexion</button>
        </div>
      </header>
      <main className="admin-content">
        <PageHeading
          title="Catégories du marché"
          subtitle="Créez et gérez les catégories disponibles pour les annonces des producteurs."
          action={<button className="button button-primary" onClick={openCreate}><Plus size={17} /> Nouvelle catégorie</button>}
        />
        {error && <ErrorState message={error} onRetry={() => void loadCategories()} />}
        {loading ? <LoadingState label="Chargement des catégories…" /> : categories.length === 0 && !error ? (
          <section className="panel admin-empty">
            <FolderTree size={30} />
            <h2>Aucune catégorie pour le moment.</h2>
            <p>Créez une catégorie pour permettre aux producteurs de classer leurs annonces.</p>
            <button className="button button-primary" onClick={openCreate}><Plus size={16} /> Créer une catégorie</button>
          </section>
        ) : (
          <section className="panel admin-category-panel">
            <div className="admin-category-panel-heading"><div><h2>Catégories existantes</h2><p>{categories.length} catégorie{categories.length === 1 ? "" : "s"}</p></div><FolderTree size={20} /></div>
            <div className="admin-category-list">
              {categories.map((category, index) => {
                const id = categoryId(category);
                return (
                  <article className="admin-category-item" key={id || index}>
                    <span className="category-symbol"><FolderTree size={18} /></span>
                    <div className="admin-category-copy">
                      <h3>{text(category.nom, "Catégorie sans nom")}</h3>
                      <p>{text(category.description, "Aucune description.")}</p>
                      {id && <small>{id}</small>}
                    </div>
                    <div className="admin-category-actions">
                      <button className="icon-button" aria-label={`Modifier ${text(category.nom, "la catégorie")}`} onClick={() => openEdit(category)}><Pencil size={16} /></button>
                      <button className="icon-button danger-action" aria-label={`Supprimer ${text(category.nom, "la catégorie")}`} disabled={deletingId === id} onClick={() => void removeCategory(category)}><Trash2 size={16} /></button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>
      {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setModalOpen(false); setEditing(null); } }}>
        <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="category-modal-title">
          <div className="modal-heading">
            <div><span className="eyebrow">ADMINISTRATION</span><h2 id="category-modal-title">{editing ? "Modifier la catégorie" : "Créer une catégorie"}</h2></div>
            <button className="icon-button" onClick={() => { setModalOpen(false); setEditing(null); }} aria-label="Fermer"><X size={19} /></button>
          </div>
          <form className="stack-form" onSubmit={(event) => void saveCategory(event)}>
            <label className="form-field">Nom *
              <input name="nom" required defaultValue={text(editing?.nom)} placeholder="Ex. Céréales" />
            </label>
            <label className="form-field">Description *
              <textarea name="description" rows={4} required defaultValue={text(editing?.description)} placeholder="Décrivez les produits concernés…" />
            </label>
            <button className="button button-primary button-full" type="submit" disabled={saving}>{saving ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Créer la catégorie"}</button>
          </form>
          {editingId && <p className="admin-edit-note">Les annonces existantes conservent leur catégorie. La suppression est refusée par le serveur si des produits y sont liés.</p>}
        </section>
      </div>}
    </div>
  );
}
