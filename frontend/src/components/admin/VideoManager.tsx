'use client';

import { useState, useEffect, useTransition } from 'react';
import { Video, Plus, Trash2, ExternalLink } from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import { fetchAllVideosAction, addVideoAction, deleteVideoAction } from '@/app/admin/actions';
import { extractYouTubeId, getYouTubeThumbnail, type GalleryVideo } from '@/lib/youtube';

interface VideoManagerProps {
  onStatus: (msg: string, isError?: boolean) => void;
}

export default function VideoManager({ onStatus }: VideoManagerProps) {
  const [videos, setVideos] = useState<GalleryVideo[]>([]);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [videoToDelete, setVideoToDelete] = useState<GalleryVideo | null>(null);
  const [isPending, startTransition] = useTransition();

  const previewId = extractYouTubeId(url);

  const loadVideos = async () => {
    setLoading(true);
    const result = await fetchAllVideosAction();
    if (result.success) setVideos(result.data);
    else onStatus(result.error || 'Erro ao buscar vídeos', true);
    setLoading(false);
  };

  useEffect(() => {
    loadVideos();
  }, []);

  const handleAdd = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!previewId) {
      onStatus('Cole uma URL válida do YouTube.', true);
      return;
    }

    startTransition(async () => {
      const result = await addVideoAction(url, title);
      if (result.success) {
        onStatus('Vídeo adicionado com sucesso!');
        setUrl('');
        setTitle('');
        await loadVideos();
      } else {
        onStatus(result.error || 'Erro ao adicionar vídeo', true);
      }
    });
  };

  const confirmDelete = async () => {
    if (!videoToDelete) return;
    setLoading(true);
    const result = await deleteVideoAction(videoToDelete.id);
    if (result.success) onStatus('Vídeo removido com sucesso!');
    else onStatus(result.error || 'Erro ao remover vídeo', true);
    setVideoToDelete(null);
    await loadVideos();
    setLoading(false);
  };

  return (
    <div className="grid lg:grid-cols-3 gap-8 mb-12">
      {/* Add Video Form */}
      <div className="lg:col-span-1">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 sticky top-8">
          <h2 className="text-lg font-semibold text-slate-800 mb-6 flex items-center gap-2">
            <Video size={20} className="text-blue-600" />
            Novo Vídeo (YouTube)
          </h2>
          <form onSubmit={handleAdd} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">URL do YouTube</label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                required
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
              />
            </div>

            {previewId && (
              <div className="aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                <img
                  src={getYouTubeThumbnail(previewId)}
                  alt="Prévia do vídeo"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Título <span className="text-slate-400 font-normal">(opcional — puxa do YouTube se vazio)</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Montagem de guarda-roupa planejado"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={isPending || !previewId}
              className="w-full py-3 rounded-xl font-semibold text-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-200 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed"
            >
              <Plus size={18} />
              {isPending ? 'Salvando...' : 'Adicionar Vídeo'}
            </button>
          </form>
        </div>
      </div>

      {/* Videos Grid */}
      <div className="lg:col-span-2">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-video bg-slate-100 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : videos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {videos.map((video) => (
              <div
                key={video.id}
                className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-200 flex flex-col"
              >
                <div className="relative aspect-video bg-slate-900">
                  <img
                    src={getYouTubeThumbnail(video.youtube_id)}
                    alt={video.title || 'Vídeo do YouTube'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-slate-800 truncate">
                    {video.title || video.youtube_id}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={`https://www.youtube.com/watch?v=${video.youtube_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Abrir no YouTube"
                    >
                      <ExternalLink size={16} />
                    </a>
                    <button
                      onClick={() => setVideoToDelete(video)}
                      className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Remover Vídeo"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
            <Video size={32} className="mx-auto text-slate-300 mb-3" />
            <p className="text-slate-400 font-medium">Nenhum vídeo cadastrado ainda.</p>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(videoToDelete)}
        onClose={() => setVideoToDelete(null)}
        onConfirm={confirmDelete}
        title="Remover Vídeo?"
        message="Tem certeza que deseja remover este vídeo do site?"
      />
    </div>
  );
}
