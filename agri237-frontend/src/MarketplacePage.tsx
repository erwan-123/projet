import { useCallback, useEffect, useState } from "react";
import { ArrowRight, MapPin, Search, SlidersHorizontal, Sprout, Store } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { agricultureApi, asList, asRecord, getAnnouncementPhotos, text, numeric, type ApiRecord } from "../../api/agri.api.js";
import { AnnouncementImage } from "../../components/app/AnnouncementImage.js";
import { EmptyState, ErrorState, LoadingState, PageHeading, formatCFA, getErrorMessage } from "../../components/app/ui.js";

function productName(product: ApiRecord) {
  return text(product.nom, "Produit agricole");
}

function productImage(product: ApiRecord) {
  return getAnnouncementPhotos(product)[0]?.url ?? "";
}

export function MarketplacePage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<ApiRecord[]>([]);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [region, setRegion] = useState("");
  const [appliedRegion, setAppliedRegion] = useState("");
  const [availableOnly, setAvailableOnly] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProducts = useCallback(async (nextPage = 1) => {
    setLoading(true);
    setError("");
    try {
      const response = await agricultureApi.listAnnouncements({
        recherche: appliedQuery.trim() || undefined,
        localisation: appliedRegion.trim() || undefined,
        disponible: availableOnly ? "true" : undefined,
        page: nextPage,
        limit: 12,
      });
      setProducts(asList(response, ["annonces", "items", "results"]));
      const pagination = asRecord(asRecord(response).pagination);
      setTotalPages(Math.max(1, numeric(pagination.totalPages) || 1));
      setPage(nextPage);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [availableOnly, appliedQuery, appliedRegion]);

  useEffect(() => {
    void loadProducts(1);
  }, [availableOnly, loadProducts, query, region]);

  return (
    <section className="page-enter">
      <PageHeading
        title="Le marché, au plus près de vous."
        subtitle="Des récoltes de saison. Des producteurs de confiance."
        action={<button className="button button-primary" onClick={() => navigate("/app/annonces/new")}><span>+</span> Publier un produit</button>}
      />
      <div className="market-banner">
        <div><span className="eyebrow">FRAIS, LOCAL ET DE SAISON</span><h2>Le meilleur de nos terres, sans détour.</h2><p>Découvrez les récoltes et échangez directement avec les producteurs.</p></div>
        <div className="banner-art" aria-hidden="true"><Sprout size={60} strokeWidth={1.2} /></div>
      </div>
      <form className="market-search" onSubmit={(event) => { event.preventDefault(); setAppliedQuery(query); setAppliedRegion(region); }}>
        <label className="search-field"><Search size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tomates, semences, fruits…" aria-label="Rechercher un produit" /></label>
        <label className="region-field"><MapPin size={18} /><input value={region} onChange={(event) => setRegion(event.target.value)} placeholder="Toutes les régions" aria-label="Filtrer par localité" /></label>
        <button type="submit" className="button button-outline"><SlidersHorizontal size={17} /> Rechercher</button>
      </form>
      <div className="market-toolbar">
        <div className="market-tabs"><span className="market-tab active">Tous les produits</span></div>
        <label className="check-label"><input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} /> Disponibles uniquement</label>
      </div>

      {loading ? <LoadingState label="Nous préparons votre marché…" /> : error ? <ErrorState message={error} onRetry={() => void loadProducts(1)} /> : products.length === 0 ? (
        <EmptyState title="Pas encore de récolte ici." description="Aucun produit ne correspond à cette recherche. Modifiez les filtres ou réessayez plus tard." action={<button className="button button-primary" onClick={() => { setQuery(""); setAppliedQuery(""); setRegion(""); setAppliedRegion(""); setAvailableOnly(false); }}>Réinitialiser les filtres</button>} />
      ) : (
        <>
          <div className="product-grid">
            {products.map((product, index) => {
              const id = text(product.id);
              const image = productImage(product);
              const category = asRecord(product.categorie);
              return (
                <button className="product-card" key={id || `${productName(product)}-${index}`} onClick={() => id && navigate(`/app/annonces/${encodeURIComponent(id)}`)}>
                  <div className={`product-image product-tone-${index % 4}`}>
                    <AnnouncementImage src={image} alt={productName(product)} />
                    {!image && <span className="product-placeholder-label">{productName(product)}</span>}
                    <span className="product-category">{text(category.nom, text(product.categorieNom, "Récolte"))}</span>
                  </div>
                  <div className="product-card-body">
                    <div className="product-title-row"><h3>{productName(product)}</h3><ArrowRight size={17} /></div>
                    <p className="product-price">{formatCFA(numeric(product.prix))}<span> / {text(product.unite, "unité")}</span></p>
                    <div className="product-card-meta"><span><MapPin size={14} />{text(product.localisation, "Localisation non précisée")}</span><span className={product.estDisponible === false ? "status-unavailable" : "status-available"}>{product.estDisponible === false ? "Indisponible" : "Disponible"}</span></div>
                  </div>
                </button>
              );
            })}
          </div>
          {totalPages > 1 && <div className="pagination"><button className="button button-outline" disabled={page <= 1} onClick={() => void loadProducts(page - 1)}>Précédent</button><span>Page {page} sur {totalPages}</span><button className="button button-outline" disabled={page >= totalPages} onClick={() => void loadProducts(page + 1)}>Suivant <ArrowRight size={15} /></button></div>}
        </>
      )}
      {!loading && !error && products.length > 0 && <p className="results-caption"><Store size={14} /> {products.length} produit{products.length > 1 ? "s" : ""} affiché{products.length > 1 ? "s" : ""}. Les prix sont fixés par les producteurs.</p>}
    </section>
  );
}
