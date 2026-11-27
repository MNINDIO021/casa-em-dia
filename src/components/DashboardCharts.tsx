import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  G,
  Line,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';

export type LancamentoGrafico = {
  id: string;
  tipo: 'despesa' | 'receita';
  descricao: string;
  categoria: string;
  valor: number;
  data_lancamento: string;
  status?: string | null;
};

type Props = {
  lancamentos: LancamentoGrafico[];
  carregando: boolean;
  erro?: string | null;
};

const NOMES_MESES = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const CORES_CATEGORIAS = [
  '#205C3B',
  '#B42318',
  '#D97706',
  '#1D4ED8',
  '#7C3AED',
  '#0F766E',
  '#BE185D',
  '#4B5563',
];

function formatarMoeda(valor: number) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function extrairAnoMes(dataStr: string): string | null {
  if (!dataStr) return null;
  const limpa = dataStr.trim();

  const isoMatch = limpa.match(/^(\d{4})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}`;
  }

  const brMatch = limpa.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}`;
  }

  return null;
}

export function DashboardCharts({ lancamentos, carregando, erro }: Props) {
  const [mesSelecionadoIdx, setMesSelecionadoIdx] = useState<number>(5);
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<
    string | null
  >(null);

  const lancamentosValidos = useMemo(() => {
    return lancamentos.filter((item) => {
      const st = (item.status ?? '').toLowerCase();
      return st !== 'cancelado' && st !== 'cancelada';
    });
  }, [lancamentos]);

  const dadosEvolucao = useMemo(() => {
    const hoje = new Date();
    const meses: {
      chave: string;
      label: string;
      labelCompleta: string;
      receitas: number;
      despesas: number;
    }[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const ano = d.getFullYear();
      const mes = d.getMonth();
      const chave = `${ano}-${String(mes + 1).padStart(2, '0')}`;
      meses.push({
        chave,
        label: NOMES_MESES[mes],
        labelCompleta: `${NOMES_MESES[mes]}/${String(ano).slice(-2)}`,
        receitas: 0,
        despesas: 0,
      });
    }

    const mapa = new Map(meses.map((m) => [m.chave, m]));

    for (const item of lancamentosValidos) {
      const chave = extrairAnoMes(item.data_lancamento);
      if (!chave) continue;
      const alvo = mapa.get(chave);
      if (!alvo) continue;

      if (item.tipo === 'receita') {
        alvo.receitas += item.valor;
      } else {
        alvo.despesas += item.valor;
      }
    }

    return meses;
  }, [lancamentosValidos]);

  const temDadosEvolucao = useMemo(
    () => dadosEvolucao.some((m) => m.receitas > 0 || m.despesas > 0),
    [dadosEvolucao]
  );

  const dadosCategorias = useMemo(() => {
    const mapa = new Map<string, number>();

    for (const item of lancamentosValidos) {
      if (item.tipo !== 'despesa') continue;
      const cat = item.categoria?.trim() || 'Outros';
      mapa.set(cat, (mapa.get(cat) ?? 0) + item.valor);
    }

    const total = Array.from(mapa.values()).reduce((acc, v) => acc + v, 0);

    const lista = Array.from(mapa.entries())
      .map(([categoria, valor]) => ({
        categoria,
        valor,
        porcentagem: total > 0 ? (valor / total) * 100 : 0,
      }))
      .sort((a, b) => b.valor - a.valor)
      .map((item, idx) => ({
        ...item,
        cor: CORES_CATEGORIAS[idx % CORES_CATEGORIAS.length],
      }));

    return { total, lista };
  }, [lancamentosValidos]);

  const svgW = 320;
  const svgH = 175;
  const padL = 18;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;

  const maxValorLinha = useMemo(() => {
    const maior = Math.max(
      ...dadosEvolucao.flatMap((m) => [m.receitas, m.despesas]),
      0
    );
    return maior > 0 ? maior * 1.15 : 100;
  }, [dadosEvolucao]);

  const getX = (idx: number) => padL + (idx * chartW) / 5;
  const getY = (val: number) => padT + chartH - (val / maxValorLinha) * chartH;

  const pontosReceitas = dadosEvolucao
    .map((m, i) => `${getX(i)},${getY(m.receitas)}`)
    .join(' ');
  const pontosDespesas = dadosEvolucao
    .map((m, i) => `${getX(i)},${getY(m.despesas)}`)
    .join(' ');

  const mesAtivo = dadosEvolucao[mesSelecionadoIdx] ?? dadosEvolucao[5];

  const donutSize = 190;
  const strokeWidth = 28;
  const center = donutSize / 2;
  const radius = (donutSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const catAtiva = dadosCategorias.lista.find(
    (c) => c.categoria === categoriaSelecionada
  );

  if (carregando && lancamentos.length === 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Gráficos do Dashboard</Text>
        <Text style={styles.stateText}>Carregando indicadores financeiros...</Text>
      </View>
    );
  }

  if (erro) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Gráficos do Dashboard</Text>
        <Text style={styles.errorText}>
          Não foi possível carregar os gráficos: {erro}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Evolução Financeira</Text>
            <Text style={styles.cardSubtitle}>Últimos 6 meses • Toque no mês</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: '#205C3B' }]} />
              <Text style={styles.legendText}>Entradas</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: '#B42318' }]} />
              <Text style={styles.legendText}>Despesas</Text>
            </View>
          </View>
        </View>

        {!temDadosEvolucao ? (
          <View style={styles.emptyBox}>
            <Text style={styles.stateText}>
              Sem movimentações nos últimos 6 meses para exibir o gráfico.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.tooltipBox}>
              <Text style={styles.tooltipMonth}>{mesAtivo.labelCompleta}</Text>
              <View style={styles.tooltipValues}>
                <Text style={styles.tooltipIncome}>
                  ↑ {formatarMoeda(mesAtivo.receitas)}
                </Text>
                <Text style={styles.tooltipExpense}>
                  ↓ {formatarMoeda(mesAtivo.despesas)}
                </Text>
              </View>
            </View>

            <Svg width="100%" height={180} viewBox={`0 0 ${svgW} ${svgH}`}>
              {[0, 0.5, 1].map((fator) => {
                const y = padT + chartH * fator;
                return (
                  <Line
                    key={fator}
                    x1={padL}
                    y1={y}
                    x2={svgW - padR}
                    y2={y}
                    stroke="#E6ECE7"
                    strokeWidth={1}
                    strokeDasharray="4,4"
                  />
                );
              })}

              <Line
                x1={getX(mesSelecionadoIdx)}
                y1={padT}
                x2={getX(mesSelecionadoIdx)}
                y2={padT + chartH}
                stroke="#DCE5DE"
                strokeWidth={2}
              />

              <Polyline
                points={pontosReceitas}
                fill="none"
                stroke="#205C3B"
                strokeWidth={2.5}
              />
              <Polyline
                points={pontosDespesas}
                fill="none"
                stroke="#B42318"
                strokeWidth={2.5}
              />

              {dadosEvolucao.map((m, idx) => {
                const cx = getX(idx);
                const selecionado = idx === mesSelecionadoIdx;
                return (
                  <G key={m.chave}>
                    <Circle
                      cx={cx}
                      cy={getY(m.receitas)}
                      r={selecionado ? 5.5 : 3.5}
                      fill="#205C3B"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                    <Circle
                      cx={cx}
                      cy={getY(m.despesas)}
                      r={selecionado ? 5.5 : 3.5}
                      fill="#B42318"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                    <SvgText
                      x={cx}
                      y={svgH - 8}
                      fontSize="11"
                      fontWeight={selecionado ? '800' : '600'}
                      fill={selecionado ? '#183D2B' : '#78847C'}
                      textAnchor="middle">
                      {m.label}
                    </SvgText>
                    <Rect
                      x={cx - 24}
                      y={0}
                      width={48}
                      height={svgH}
                      fill="transparent"
                      onPress={() => setMesSelecionadoIdx(idx)}
                    />
                  </G>
                );
              })}
            </Svg>
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Despesas por Categoria</Text>
        <Text style={styles.cardSubtitle}>
          Toque em uma fatia ou categoria para ver os detalhes
        </Text>

        {dadosCategorias.lista.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.stateText}>
              Nenhuma despesa cadastrada para montar o gráfico por categoria.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.donutContainer}>
              <Svg width={donutSize} height={donutSize}>
                <G rotation="-90" origin={`${center}, ${center}`}>
                  {(() => {
                    let acumulado = 0;
                    return dadosCategorias.lista.map((item) => {
                      const fracao = item.valor / dadosCategorias.total;
                      const comprimento = fracao * circumference;
                      const offset = -acumulado * circumference;
                      acumulado += fracao;
                      const ativa = categoriaSelecionada === item.categoria;

                      return (
                        <Circle
                          key={item.categoria}
                          cx={center}
                          cy={center}
                          r={radius}
                          fill="transparent"
                          stroke={item.cor}
                          strokeWidth={ativa ? strokeWidth + 5 : strokeWidth}
                          strokeDasharray={`${comprimento} ${circumference}`}
                          strokeDashoffset={offset}
                          onPress={() =>
                            setCategoriaSelecionada((prev) =>
                              prev === item.categoria ? null : item.categoria
                            )
                          }
                        />
                      );
                    });
                  })()}
                </G>
              </Svg>

              <View style={styles.donutCenter} pointerEvents="none">
                <Text style={styles.donutCenterLabel} numberOfLines={1}>
                  {catAtiva ? catAtiva.categoria : 'Total Gasto'}
                </Text>
                <Text style={styles.donutCenterValue}>
                  {formatarMoeda(catAtiva ? catAtiva.valor : dadosCategorias.total)}
                </Text>
                {catAtiva && (
                  <Text style={styles.donutCenterPct}>
                    {catAtiva.porcentagem.toFixed(1)}%
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.catList}>
              {dadosCategorias.lista.map((item) => {
                const ativa = categoriaSelecionada === item.categoria;
                return (
                  <Pressable
                    key={item.categoria}
                    style={[styles.catRow, ativa && styles.catRowActive]}
                    onPress={() =>
                      setCategoriaSelecionada((prev) =>
                        prev === item.categoria ? null : item.categoria
                      )
                    }>
                    <View style={styles.catLeft}>
                      <View style={[styles.catDot, { backgroundColor: item.cor }]} />
                      <Text style={styles.catName}>{item.categoria}</Text>
                    </View>
                    <View style={styles.catRight}>
                      <Text style={styles.catValue}>{formatarMoeda(item.valor)}</Text>
                      <Text style={styles.catPct}>
                        {item.porcentagem.toFixed(1)}%
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 20,
    marginTop: 22,
    gap: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E6ECE7',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardTitle: {
    color: '#183D2B',
    fontSize: 17,
    fontWeight: '800',
  },
  cardSubtitle: {
    color: '#78847C',
    fontSize: 12,
    marginTop: 2,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: '#637269',
    fontSize: 11,
    fontWeight: '700',
  },
  tooltipBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F5F7F5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E6ECE7',
  },
  tooltipMonth: {
    color: '#183D2B',
    fontSize: 13,
    fontWeight: '800',
  },
  tooltipValues: {
    flexDirection: 'row',
    gap: 12,
  },
  tooltipIncome: {
    color: '#205C3B',
    fontSize: 12,
    fontWeight: '800',
  },
  tooltipExpense: {
    color: '#B42318',
    fontSize: 12,
    fontWeight: '800',
  },
  emptyBox: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  stateText: {
    color: '#78847C',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  errorText: {
    color: '#B42318',
    fontSize: 13,
    marginTop: 8,
  },
  donutContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  donutCenter: {
    position: 'absolute',
    width: 115,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenterLabel: {
    color: '#78847C',
    fontSize: 11,
    fontWeight: '700',
  },
  donutCenterValue: {
    color: '#183D2B',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  donutCenterPct: {
    color: '#B42318',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  catList: {
    gap: 8,
  },
  catRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#F9FBF9',
    borderWidth: 1,
    borderColor: '#EEF2EF',
  },
  catRowActive: {
    backgroundColor: '#EEF5F0',
    borderColor: '#205C3B',
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  catName: {
    color: '#183D2B',
    fontSize: 13,
    fontWeight: '700',
  },
  catRight: {
    alignItems: 'flex-end',
  },
  catValue: {
    color: '#183D2B',
    fontSize: 13,
    fontWeight: '800',
  },
  catPct: {
    color: '#78847C',
    fontSize: 11,
    fontWeight: '600',
  },
});