import { supabase } from '@/lib/supabase';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type ContaAlerta = {
  id: string;
  descricao: string;
  valor: number;
  data_vencimento: string;
};

type Props = {
  gatilhoAtualizacao?: number;
  onAbrirPlanejamento: () => void;
};

function formatarMoeda(valor: number) {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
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
      const contaFormatada = {
        id: item.id,
        descricao: item.descricao,
        valor: Number(item.valor || 0),
        data_vencimento: item.data_vencimento,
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

  const totalAlertas = vencidas.length + proximas.length;
  if (totalAlertas === 0) {
    return null;
  }

  const temVencida = vencidas.length > 0;
  const destaque = vencidas[0] ?? proximas[0];
  const somaTotal = [...vencidas, ...proximas].reduce(
    (acc, c) => acc + c.valor,
    0
  );

  return (
    <Pressable
      style={[
        styles.card,
        temVencida ? styles.cardVencida : styles.cardProxima,
      ]}
      onPress={onAbrirPlanejamento}>
      <View style={styles.topo}>
        <Text
          style={[
            styles.badge,
            temVencida ? styles.badgeVencida : styles.badgeProxima,
          ]}>
          {temVencida
            ? `${vencidas.length} conta(s) vencida(s)`
            : `${proximas.length} vencendo em até 7 dias`}
        </Text>
        <Text style={styles.acao}>Ver contas →</Text>
      </View>

      <Text style={styles.titulo} numberOfLines={1}>
        {destaque.descricao} • {formatarDataBr(destaque.data_vencimento)}
      </Text>

      <Text style={styles.resumo}>
        Total em alerta: {formatarMoeda(somaTotal)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
  },
  cardVencida: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  cardProxima: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  topo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  badge: {
    fontSize: 12,
    fontWeight: '800',
  },
  badgeVencida: {
    color: '#B91C1C',
  },
  badgeProxima: {
    color: '#B45309',
  },
  acao: {
    fontSize: 12,
    fontWeight: '700',
    color: '#183D2B',
  },
  titulo: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  resumo: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    marginTop: 4,
  },
});