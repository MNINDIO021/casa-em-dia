import { supabase } from '@/lib/supabase';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type ContaAlerta = {
  id: string;
  descricao: string;
  valor: number;
  data_vencimento: string;
  diasRestantes: number;
};

type Props = {
  gatilhoAtualizacao?: number;
  onAbrirPlanejamento: () => void;
};

function formatarMoeda(valor: number) {
  return `$ ${valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatarDataBr(dataIso: string) {
  const parte = dataIso.slice(0, 10);
  const [ano, mes, dia] = parte.split('-');
  if (!ano || !mes || !dia) return dataIso;
  return `${dia}/${mes}/${ano}`;
}

function diferencaDias(dataIso: string): number {
  const parte = dataIso.slice(0, 10);
  const [ano, mes, dia] = parte.split('-').map(Number);
  if (!ano || !mes || !dia) return 999;

  const hoje = new Date();
  const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const alvo = new Date(ano, mes - 1, dia);
  const umDiaMs = 1000 * 60 * 60 * 24;

  return Math.round((alvo.getTime() - inicioHoje.getTime()) / umDiaMs);
}

function textoPrazo(dias: number) {
  if (dias < 0) {
    const atraso = Math.abs(dias);
    return atraso === 1 ? 'Venceu ontem' : `Venceu há ${atraso} dias`;
  }
  if (dias === 0) return 'Vence hoje';
  if (dias === 1) return 'Vence amanhã';
  return `Vence em ${dias} dias`;
}

export function AlertaContasCard({
  gatilhoAtualizacao = 0,
  onAbrirPlanejamento,
}: Props) {
  const [vencidas, setVencidas] = useState<ContaAlerta[]>([]);
  const [proximas, setProximas] = useState<ContaAlerta[]>([]);

  const carregarAlertas = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setVencidas([]);
      setProximas([]);
      return;
    }

    const { data, error } = await supabase
      .from('planejamento_contas')
      .select('id, descricao, valor, data_vencimento')
      .eq('user_id', user.id)
      .eq('pago', false)
      .order('data_vencimento', { ascending: true });

    if (error || !data) {
      setVencidas([]);
      setProximas([]);
      return;
    }

    const listaVencidas: ContaAlerta[] = [];
    const listaProximas: ContaAlerta[] = [];

    for (const item of data) {
      const dias = diferencaDias(item.data_vencimento);
      const contaFormatada: ContaAlerta = {
        id: item.id,
        descricao: item.descricao,
        valor: Number(item.valor || 0),
        data_vencimento: item.data_vencimento,
        diasRestantes: dias,
      };

      if (dias < 0) {
        listaVencidas.push(contaFormatada);
      } else if (dias <= 7) {
        listaProximas.push(contaFormatada);
      }
    }

    setVencidas(listaVencidas);
    setProximas(listaProximas);
  }, []);

  useEffect(() => {
    carregarAlertas();
  }, [carregarAlertas, gatilhoAtualizacao]);

  const todas = [...vencidas, ...proximas];
  if (todas.length === 0) {
    return null;
  }

  const temVencida = vencidas.length > 0;
  const somaTotal = todas.reduce((acc, c) => acc + c.valor, 0);
  const visiveis = todas.slice(0, 3);

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>
        {temVencida ? 'Contas vencidas' : 'Próximos vencimentos'}
      </Text>

      <Pressable style={styles.card} onPress={onAbrirPlanejamento}>
        <View style={styles.header}>
          <Text style={styles.subtitle}>
            {temVencida
              ? `${vencidas.length} vencida(s) • ${proximas.length} próxima(s)`
              : `${proximas.length} conta(s) nos próximos 7 dias`}
          </Text>

          <View
            style={[
              styles.badge,
              temVencida ? styles.badgeVencida : styles.badgeProxima,
            ]}>
            <Text
              style={[
                styles.badgeText,
                temVencida ? styles.badgeTextVencida : styles.badgeTextProxima,
              ]}>
              {temVencida ? 'Atenção' : 'Em breve'}
            </Text>
          </View>
        </View>

        <View style={styles.lista}>
          {visiveis.map((conta) => {
            const atrasada = conta.diasRestantes < 0;
            return (
              <View key={conta.id} style={styles.linhaConta}>
                <View
                  style={[
                    styles.indicador,
                    atrasada
                      ? styles.indicadorVencida
                      : styles.indicadorProxima,
                  ]}
                />
                <View style={styles.contaInfo}>
                  <Text style={styles.contaDesc} numberOfLines={1}>
                    {conta.descricao}
                  </Text>
                  <Text
                    style={[
                      styles.contaPrazo,
                      atrasada && styles.contaPrazoVencida,
                    ]}>
                    {textoPrazo(conta.diasRestantes)} •{' '}
                    {formatarDataBr(conta.data_vencimento)}
                  </Text>
                </View>
                <Text style={styles.contaValor}>
                  {formatarMoeda(conta.valor)}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.footer}>
          <Text style={styles.totalLabel}>
            Total pendente:{' '}
            <Text style={styles.totalValor}>{formatarMoeda(somaTotal)}</Text>
          </Text>
          <Text style={styles.acao}>Ver tudo →</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 22,
    marginBottom: 8,
    marginHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#183D2B',
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE7',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  subtitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeVencida: {
    backgroundColor: '#FEE2E2',
  },
  badgeProxima: {
    backgroundColor: '#FEF3C7',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  badgeTextVencida: {
    color: '#B91C1C',
  },
  badgeTextProxima: {
    color: '#B45309',
  },
  lista: {
    gap: 10,
    marginBottom: 12,
  },
  linhaConta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FBF9',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#EEF2EF',
  },
  indicador: {
    width: 4,
    height: 28,
    borderRadius: 4,
    marginRight: 10,
  },
  indicadorVencida: {
    backgroundColor: '#DC2626',
  },
  indicadorProxima: {
    backgroundColor: '#D97706',
  },
  contaInfo: {
    flex: 1,
    paddingRight: 8,
  },
  contaDesc: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  contaPrazo: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 2,
  },
  contaPrazoVencida: {
    color: '#B91C1C',
  },
  contaValor: {
    fontSize: 13,
    fontWeight: '800',
    color: '#183D2B',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EF',
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  totalValor: {
    fontWeight: '800',
    color: '#111827',
  },
  acao: {
    fontSize: 12,
    fontWeight: '800',
    color: '#183D2B',
  },
});