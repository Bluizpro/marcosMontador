'use client';

import { useState, useEffect, useTransition } from 'react';
import { supabase } from '@/services/supabase';
import { LogOut, Trash2, Upload, CheckCircle2, AlertCircle, ImageIcon, Video, Menu, X, BarChart3, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import VideoManager from './VideoManager';
import UtmDashboard from './UtmDashboard';
import { fetchAllImagesAction, uploadImageAction, deleteImageAction } from '@/app/admin/actions';

type AdminTab = 'fotos' | 'videos' | 'utm';

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof ImageIcon }[] = [
  { id: 'fotos', label: 'Fotos', icon: ImageIcon },
  { id: 'videos', label: 'Vídeos (YouTube)', icon: Video },
  { id: 'utm', label: 'Tráfego / UTM', icon: BarChart3 },
];

type GalleryImage = { id: number; category: string; url: string };

const CATEGORIES = ['salas', 'cozinhas', 'quartos', 'lazer', 'escritórios'];

export default function GalleryManager({ userEmail }: { userEmail?: string }) {
  const [activeTab, setActiveTab] = useState<AdminTab>('fotos');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [category, setCategory] = useState('salas');
  const [activeFilter, setActiveFilter] = useState('todas');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ msg: '', isError: false });
  const [modalOpen, setModalOpen] = useState(false);
  const [imageToDelete, setImageToDelete] = useState<GalleryImage | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [isPending, startTransition] = useTransition();

  const showStatus = (msg: string, isError = false) => {
    setStatus({ msg, isError });
    setTimeout(() => setStatus({ msg: '', isError: false }), 3000);
  };

  const loadImages = async () => {
    setLoading(true);
    const { success, data } = await fetchAllImagesAction();
    if (success) setImages(data);
    else showStatus('Erro ao buscar fotos', true);
    setLoading(false);
  };

  useEffect(() => { loadImages(); }, []);

  const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fileInput = form.elements.namedItem('fileInput') as HTMLInputElement;
    const file = fileInput.files?.[0];
    if (!file) return showStatus('Selecione um arquivo antes de enviar.', true);
    if (file.size > 2 * 1024 * 1024) return showStatus('A imagem não pode ultrapassar 2 MB.', true);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);

    startTransition(async () => {
      try {
        const result = await uploadImageAction(formData);
        if (result.success) {
          showStatus('Foto adicionada com sucesso!');
          fileInput.value = '';
          setSelectedFileName('');
          await loadImages();
        } else {
          showStatus(result.error || 'Erro ao subir foto', true);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro inesperado ao enviar foto';
        showStatus(msg, true);
      }
    });
  };

  const confirmDelete = async () => {
    if (!imageToDelete) return;
    setLoading(true);
    const result = await deleteImageAction(imageToDelete.id, imageToDelete.url);
    if (result.success) {
      showStatus('Foto removida com sucesso!');
    } else {
      showStatus('Erro ao deletar', true);
    }
    setModalOpen(false);
    setImageToDelete(null);
    await loadImages();
    setLoading(false);
  };

  const filteredImages = activeFilter === 'todas'
    ? images
    : images.filter((img) => img.category === activeFilter);

  const countByCategory = (cat: string) => images.filter((img) => img.category === cat).length;

  const activeLabel = NAV_ITEMS.find((item) => item.id === activeTab)?.label || 'Painel';

  const sidebarContent = (isMobile: boolean) => (
    <div className="w-64 h-full flex flex-col justify-between bg-[#14171c] text-slate-200 border-r border-white/10">
      <div>
        <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/marcos_montador.png"
              alt="Marcos Montador"
              className="w-9 h-9 rounded-full object-contain bg-white/10 p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <p className="font-bold text-sm text-white truncate">Marcos Montador</p>
              <p className="text-[11px] text-slate-400">Painel admin</p>
            </div>
          </div>
          <button
            onClick={() => (isMobile ? setMobileMenuOpen(false) : setSidebarOpen(false))}
            aria-label="Recolher menu"
            title="Recolher menu"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            {isMobile ? <X size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => {
                setActiveTab(id);
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeTab === id
                  ? 'bg-white/10 text-white font-semibold'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>
      </div>

      <div className="p-4 border-t border-white/10 space-y-2">
        {userEmail && (
          <p className="text-xs text-slate-400 truncate px-2" title={userEmail}>
            {userEmail}
          </p>
        )}
        <button
          onClick={() => supabase.auth.signOut()}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all"
        >
          <LogOut size={16} />
          Sair
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-100 flex">
      {/* Sidebar Desktop (aberta e recolhível, empurra o conteúdo) */}
      <aside
        className={`hidden md:block shrink-0 sticky top-0 h-screen overflow-hidden transition-all duration-300 ${
          sidebarOpen ? 'w-64' : 'w-0'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Sidebar Mobile (drawer) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 md:hidden transform transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent(true)}
      </aside>

      {/* Conteúdo Principal */}
      <main className="flex-1 min-w-0">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 md:py-8">
          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
              {/* Botão mobile */}
              <button
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Abrir menu"
                className="md:hidden p-2.5 bg-white text-slate-800 rounded-xl shadow-sm border border-slate-200 hover:bg-slate-50"
              >
                <Menu size={20} />
              </button>
              {/* Botão desktop quando sidebar está recolhida */}
              {!sidebarOpen && (
                <button
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Expandir menu"
                  title="Expandir menu"
                  className="hidden md:inline-flex p-2.5 bg-white text-slate-800 rounded-xl shadow-sm border border-slate-200 hover:bg-slate-50 transition-all"
                >
                  <PanelLeftOpen size={20} />
                </button>
              )}
              <div>
                <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">{activeLabel}</h1>
                <p className="text-slate-500 text-sm mt-0.5">
                  Administre fotos, vídeos e tráfego de Marcos Montador
                  {activeTab === 'fotos' && images.length > 0 && (
                    <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                      <ImageIcon size={11} />
                      {images.length} foto{images.length !== 1 ? 's' : ''}
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>

          {activeTab === 'utm' ? (
            <UtmDashboard />
          ) : activeTab === 'videos' ? (
            <VideoManager onStatus={showStatus} />
          ) : (
          <div className="grid lg:grid-cols-3 gap-8 mb-12">
          {/* Upload Form */}
          <div className="lg:col-span-1">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 sticky top-8">
              <h2 className="text-lg font-semibold text-slate-800 mb-6 flex items-center gap-2">
                <Upload size={20} className="text-blue-600" />
                Nova Foto
              </h2>
              <form onSubmit={handleUpload} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Categoria de Destino</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat.charAt(0).toUpperCase() + cat.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Arquivo de Imagem</label>
                  <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-slate-200 rounded-xl cursor-pointer bg-slate-50 hover:bg-blue-50 hover:border-blue-300 transition-all group">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <ImageIcon size={22} className="text-slate-400 group-hover:text-blue-500 transition-colors" />
                      {selectedFileName ? (
                        <span className="text-xs font-medium text-blue-600 px-2 text-center truncate max-w-[180px]">{selectedFileName}</span>
                      ) : (
                        <span className="text-xs text-slate-400">Clique para selecionar</span>
                      )}
                    </div>
                    <input
                      name="fileInput"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setSelectedFileName(e.target.files?.[0]?.name || '')}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full py-3 rounded-xl font-semibold text-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-200 bg-blue-600 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 disabled:bg-blue-400 disabled:cursor-not-allowed"
                >
                  {isPending ? 'Subindo...' : 'Adicionar à Galeria'}
                </button>
              </form>
            </div>
          </div>

          {/* Gallery Grid */}
          <div className="lg:col-span-2">
            <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-100 mb-6 flex flex-wrap gap-2">
              <button
                onClick={() => setActiveFilter('todas')}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5 ${
                  activeFilter === 'todas' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                Todas
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${activeFilter === 'todas' ? 'bg-white/20' : 'bg-slate-100'}`}>
                  {images.length}
                </span>
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveFilter(cat)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all capitalize flex items-center gap-1.5 ${
                    activeFilter === cat ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                  <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${activeFilter === cat ? 'bg-white/20' : 'bg-slate-100'}`}>
                    {countByCategory(cat)}
                  </span>
                </button>
              ))}
            </div>

            {loading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="aspect-square bg-slate-100 animate-pulse rounded-2xl" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {filteredImages.map((img) => (
                  <div
                    key={img.id}
                    className="group relative aspect-square bg-slate-100 rounded-2xl overflow-hidden shadow-sm border border-slate-200"
                  >
                    <img
                      src={img.url}
                      alt={img.category}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3">
                      <span className="px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-[10px] uppercase font-bold text-white tracking-widest border border-white/30">
                        {img.category}
                      </span>
                      <button
                        onClick={() => { setImageToDelete(img); setModalOpen(true); }}
                        className="p-3 bg-red-600 text-white rounded-full hover:bg-red-700 hover:scale-110 transition-all shadow-xl"
                        title="Remover Foto"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!loading && filteredImages.length === 0 && (
              <div className="text-center py-20 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                <ImageIcon size={32} className="mx-auto text-slate-300 mb-3" />
                <p className="text-slate-400 font-medium">Nenhuma foto encontrada nesta categoria.</p>
              </div>
            )}
          </div>
        </div>
        )}

        <ConfirmModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onConfirm={confirmDelete}
          title="Remover Foto?"
          message="Tem certeza que deseja excluir esta foto da galeria? Esta ação não pode ser desfeita."
        />

        {status.msg && (
          <div
            className={`fixed bottom-8 right-8 px-5 py-3 rounded-2xl shadow-2xl z-50 flex items-center gap-2.5 font-medium text-white animate-in slide-in-from-bottom-4 fade-in duration-200 ${
              status.isError ? 'bg-red-600' : 'bg-slate-900'
            }`}
          >
            {status.isError
              ? <AlertCircle size={18} className="shrink-0" />
              : <CheckCircle2 size={18} className="shrink-0" />
            }
            {status.msg}
          </div>
        )}
        </div>
      </main>
    </div>
  );
}
