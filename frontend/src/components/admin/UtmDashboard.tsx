'use client';

import { useState, useEffect, useCallback } from 'react';
import { BarChart3, RefreshCw, AlertCircle, Globe, Users, Eye, TrendingUp } from 'lucide-react';
import { fetchUtmMetricsAction, type UtmMetricsResponse } from '@/app/admin/actions';

type Period = 7 | 30 | 0;

const PERIODS: { value: Period; label: string }[] = [
  { value: 7, label: '7 dias' },
  { value: 30, label: '30 dias' },
  { value: 0, label: 'Tudo' },
];

export default function UtmDashboard() {
  const [days, setDays] = useState<Period>(30);
  const [data, setData] = useState<UtmMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (period: Period) => {
    setLoading(true);
    const result = await fetchUtmMetricsAction(period);
    setData(result);
    setLoading(false);
  }, []);

  useEffect(() => {
    load(days);
  }, [days, load]);

  return (
    <div className="space-y-8">
      {/* Filtro de período */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex bg-white p-1.5 rounded-2xl shadow-sm border border-slate-100 gap-1">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setDays(p.value)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                days === p.value ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => load(days)}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Atualizar
        </button>
      </div>

      {/* Bloco 1: Rastreamento Próprio (Supabase) */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <BarChart3 size={20} className="text-blue-600" />
          Rastreamento Próprio (Supabase)
        </h2>

        {loading && !data ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-white rounded-2xl animate-pulse border border-slate-100" />
            ))}
          </div>
        ) : data?.supabase.error ? (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-2xl text-sm flex items-start gap-3">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Tabela utm_visits indisponível</p>
              <p className="text-amber-800 mt-0.5">
                Execute o SQL em <code>supabase/utm_visits.sql</code> no Supabase. ({data.supabase.error})
              </p>
            </div>
          </div>
        ) : data ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Total de Visitas" value={String(data.supabase.totalVisits)} icon={<Globe size={18} />} />
              <StatCard label="Visitas com UTM" value={String(data.supabase.withUtm)} icon={<TrendingUp size={18} />} />
              <StatCard label="Principal Origem" value={data.supabase.topSource} icon={<Users size={18} />} />
              <StatCard label="Principal Campanha" value={data.supabase.topCampaign} icon={<Eye size={18} />} />
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 font-semibold text-slate-800 text-sm">
                Origens e Campanhas (UTM)
              </div>
              {data.supabase.groups.length === 0 ? (
                <p className="p-6 text-sm text-slate-400">Nenhuma visita registrada neste período.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                      <tr>
                        <th className="px-6 py-3">Origem (utm_source)</th>
                        <th className="px-6 py-3">Mídia (utm_medium)</th>
                        <th className="px-6 py-3">Campanha (utm_campaign)</th>
                        <th className="px-6 py-3 text-right">Visitas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.supabase.groups.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="px-6 py-3 font-medium text-slate-800">{row.source}</td>
                          <td className="px-6 py-3 text-slate-600">{row.medium}</td>
                          <td className="px-6 py-3 text-slate-600">{row.campaign}</td>
                          <td className="px-6 py-3 text-right font-bold text-slate-900">{row.visits}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {data.supabase.recent.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 font-semibold text-slate-800 text-sm">
                  Últimos Acessos
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                      <tr>
                        <th className="px-6 py-3">Data</th>
                        <th className="px-6 py-3">Source / Medium</th>
                        <th className="px-6 py-3">Campaign</th>
                        <th className="px-6 py-3">Content / Term</th>
                        <th className="px-6 py-3">Página</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.supabase.recent.map((v) => (
                        <tr key={v.id} className="hover:bg-slate-50">
                          <td className="px-6 py-3 text-slate-500 whitespace-nowrap">
                            {new Date(v.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                          </td>
                          <td className="px-6 py-3 font-medium text-slate-800">
                            {v.utm_source || '(direto)'} {v.utm_medium ? `/ ${v.utm_medium}` : ''}
                          </td>
                          <td className="px-6 py-3 text-slate-600">{v.utm_campaign || '-'}</td>
                          <td className="px-6 py-3 text-slate-500">
                            {[v.utm_content, v.utm_term].filter(Boolean).join(' / ') || '-'}
                          </td>
                          <td className="px-6 py-3 text-slate-500">{v.path || '/'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        ) : null}
      </section>

      {/* Bloco 2: Google Analytics 4 */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <TrendingUp size={20} className="text-emerald-600" />
          Google Analytics 4 (GA4)
        </h2>

        {!data ? null : !data.ga4.configured ? (
          <div className="bg-slate-50 border border-slate-200 text-slate-700 p-5 rounded-2xl text-sm space-y-2">
            <p className="font-semibold text-slate-900">GA4 Data API ainda não configurada no .env</p>
            <p>
              Preencha <code>GA_PROPERTY_ID</code>, <code>GA_CLIENT_EMAIL</code> e <code>GA_PRIVATE_KEY</code> no{' '}
              <code>frontend/.env</code> (e dê permissão de Leitor na propriedade GA4 para o e-mail da Service Account).
            </p>
          </div>
        ) : data.ga4.error ? (
          <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-2xl text-sm flex items-start gap-3">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <p>{data.ga4.error}</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard label="Sessões (GA4)" value={String(data.ga4.totals.sessions)} icon={<Globe size={18} />} />
              <StatCard label="Usuários Ativos" value={String(data.ga4.totals.users)} icon={<Users size={18} />} />
              <StatCard label="Visualizações" value={String(data.ga4.totals.pageViews)} icon={<Eye size={18} />} />
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 font-semibold text-slate-800 text-sm">
                Relatório GA4 por Origem / Mídia / Campanha
              </div>
              {data.ga4.rows.length === 0 ? (
                <p className="p-6 text-sm text-slate-400">Sem dados no GA4 para este período.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                      <tr>
                        <th className="px-6 py-3">Origem</th>
                        <th className="px-6 py-3">Mídia</th>
                        <th className="px-6 py-3">Campanha</th>
                        <th className="px-6 py-3 text-right">Sessões</th>
                        <th className="px-6 py-3 text-right">Usuários</th>
                        <th className="px-6 py-3 text-right">Views</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.ga4.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="px-6 py-3 font-medium text-slate-800">{row.source}</td>
                          <td className="px-6 py-3 text-slate-600">{row.medium}</td>
                          <td className="px-6 py-3 text-slate-600">{row.campaign}</td>
                          <td className="px-6 py-3 text-right font-bold text-slate-900">{row.sessions}</td>
                          <td className="px-6 py-3 text-right text-slate-700">{row.users}</td>
                          <td className="px-6 py-3 text-right text-slate-700">{row.pageViews}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
      <div className="flex items-center justify-between text-slate-400 mb-2">
        <span className="text-xs font-semibold uppercase tracking-wider">{label}</span>
        {icon}
      </div>
      <p className="text-2xl font-bold text-slate-900 truncate" title={value}>
        {value}
      </p>
    </div>
  );
}
