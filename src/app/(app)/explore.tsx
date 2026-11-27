import { supabase } from '@/lib/supabase';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type TipoLancamento = 'despesa' | 'receita';
type FiltroTipo = 'todos' | 'despesa' | 'receita';

type LancamentoItem = {
  id: string;
  tipo: TipoLancamento;
  descricao: string;
  categoria: string;
  valor: number;
  data_lancamento: string;
};

export default function ContasScreen() {
  const [lancamentos, setLancamentos] = useState<LancamentoItem[]>([]);
  const [carregando, setCarregando] = useState(false);

  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todos');
  const [filtroCategoria, setFiltroCategoria] = useState('Todas');
  const [busca, setBusca] = useState('');

  const carregarHistorico = useCallback(async () => {
    setCarregando(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setCarregando(false);
      return;
    }

    const [{ data: receitasData }, { data: despesasData }] = await Promise.all([
      supabase
        .from('receitas')
        .select('id, descricao, categoria, valor, data_lancamento')
        .eq('user_id', user.id)
        .order('data_lancamento', { ascending: false }),
      supabase
        .from('despesas')
        .select('id, descricao, categoria, valor, data_lancamento')
        .eq('user_id', user.id)
        .order('data_lancamento', { ascending: false }),
    ]);

    const combinados: LancamentoItem[] = [
      ...(receitasData ?? []).map((item) => ({
        id: `r-${item.id}`,
        tipo: 'receita' as const,
        descricao: item.descricao,
        categoria: item.categoria || 'Outros',
        valor: Number(item.valor || 0),
        data_lancamento: item.data_lancamento,
      })),
      ...(despesasData ?? []).map((item) => ({
        id: `d-${item.id}`,
        tipo: 'despesa' as const,
        descricao: item.descricao,
        categoria: item.categoria || 'Outros',
        valor: Number(item.valor || 0),
        data_lancamento: item.data_lancamento,
      })),
    ].sort((a, b) => b.data_lancamento.localeCompare(a.data_lancamento));

    setLancamentos(combinados);
    setCarregando(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregarHistorico();
    }, [carregarHistorico])
  );

  const categoriasDisponiveis = useMemo(() => {
    const base =
      filtroTipo === 'todos'
        ? lancamentos
        : lancamentos.filter((item) => item.tipo === filtroTipo);

    const unicas = Array.from(new Set(base.map((item) => item.categoria))).sort();
    return ['Todas', ...unicas];
  }, [lancamentos, filtroTipo]);

  const lancamentosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return lancamentos.filter((item) => {
      const bateTipo = filtroTipo === 'todos' || item.tipo === filtroTipo;
      const bateCategoria =
        filtroCategoria === 'Todas' || item.categoria === filtroCategoria;
      const bateBusca =
        !termo ||
        item.descricao.toLowerCase().includes(termo) ||
        item.categoria.toLowerCase().includes(termo);

      return bateTipo && bateCategoria && bateBusca;
    });
  }, [lancamentos, filtroTipo, filtroCategoria, busca]);

  const resumoFiltrado = useMemo(() => {
    return lancamentosFiltrados.reduce(
      (acc, item) => {
        if (item.tipo === 'receita') {
          acc.receitas += item.valor;
        } else {
          acc.despesas += item.valor;
        }
        return acc;
      },
      { receitas: 0, despesas: 0 }
    );
  }, [lancamentosFiltrados]);

  function selecionarTipo(tipo: FiltroTipo) {
    setFiltroTipo(tipo);
    setFiltroCategoria('Todas');
  }

  const formatarMoeda = (valor: number) =>
    valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const saldoFiltrado = resumoFiltrado.receitas - resumoFiltrado.despesas;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.subtitle}>HISTÓRICO COMPLETO</Text>
          <Text style={styles.title}>Contas e Lançamentos</Text>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Receitas</Text>
            <Text style={styles.incomeText}>
              {formatarMoeda(resumoFiltrado.receitas)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Despesas</Text>
            <Text style={styles.expenseText}>
              {formatarMoeda(resumoFiltrado.despesas)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Saldo</Text>
            <Text
              style={[
                styles.summarySaldo,
                saldoFiltrado >= 0 ? styles.incomeText : styles.expenseText,
              ]}>
              {formatarMoeda(saldoFiltrado)}
            </Text>
          </View>
        </View>

        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por descrição ou categoria..."
            placeholderTextColor="#829087"
            value={busca}
            onChangeText={setBusca}
          />
        </View>

        <View style={styles.typeRow}>
          <Pressable
            style={[
              styles.typeBtn,
              filtroTipo === 'todos' && styles.typeBtnActive,
            ]}
            onPress={() => selecionarTipo('todos')}>
            <Text
              style={[
                styles.typeBtnText,
                filtroTipo === 'todos' && styles.typeBtnTextActive,
              ]}>
              Todos
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.typeBtn,
              filtroTipo === 'despesa' && styles.typeBtnExpenseActive,
            ]}
            onPress={() => selecionarTipo('despesa')}>
            <Text
              style={[
                styles.typeBtnText,
                filtroTipo === 'despesa' && styles.typeBtnTextActive,
              ]}>
              Gastos
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.typeBtn,
              filtroTipo === 'receita' && styles.typeBtnIncomeActive,
            ]}
            onPress={() => selecionarTipo('receita')}>
            <Text
              style={[
                styles.typeBtnText,
                filtroTipo === 'receita' && styles.typeBtnTextActive,
              ]}>
              Receitas
            </Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}>
          {categoriasDisponiveis.map((cat) => {
            const ativa = filtroCategoria === cat;
            return (
              <Pressable
                key={cat}
                style={[
                  styles.categoryChip,
                  ativa && styles.categoryChipActive,
                ]}
                onPress={() => setFiltroCategoria(cat)}>
                <Text
                  style={[
                    styles.categoryChipText,
                    ativa && styles.categoryChipTextActive,
                  ]}>
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.countText}>
          {lancamentosFiltrados.length}{' '}
          {lancamentosFiltrados.length === 1
            ? 'lançamento encontrado'
            : 'lançamentos encontrados'}
        </Text>

        {lancamentosFiltrados.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🔎</Text>
            <Text style={styles.emptyTitle}>
              {carregando ? 'Carregando histórico...' : 'Nenhum lançamento encontrado'}
            </Text>
            <Text style={styles.emptyText}>
              Tente mudar os filtros ou cadastre novos gastos e receitas na tela inicial.
            </Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {lancamentosFiltrados.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemDesc}>{item.descricao}</Text>
                  <Text style={styles.itemMeta}>
                    {item.categoria} • {item.data_lancamento}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.itemValor,
                    item.tipo === 'receita' ? styles.incomeText : styles.expenseText,
                  ]}>
                  {item.tipo === 'receita' ? '+' : '-'} {formatarMoeda(item.valor)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.footer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7F5',
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 14,
  },
  subtitle: {
    color: '#718078',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: '#183D2B',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 5,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E6ECE7',
    alignItems: 'center',
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E6ECE7',
  },
  summaryLabel: {
    color: '#718078',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  summarySaldo: {
    fontSize: 14,
    fontWeight: '800',
  },
  searchContainer: {
    marginHorizontal: 20,
    marginTop: 16,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5DE',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#183D2B',
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 14,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#EEF2EF',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DCE5DE',
  },
  typeBtnActive: {
    backgroundColor: '#183D2B',
    borderColor: '#183D2B',
  },
  typeBtnExpenseActive: {
    backgroundColor: '#B42318',
    borderColor: '#B42318',
  },
  typeBtnIncomeActive: {
    backgroundColor: '#205C3B',
    borderColor: '#205C3B',
  },
  typeBtnText: {
    color: '#244B34',
    fontSize: 13,
    fontWeight: '700',
  },
  typeBtnTextActive: {
    color: '#FFFFFF',
  },
  categoryScroll: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5DE',
  },
  categoryChipActive: {
    backgroundColor: '#205C3B',
    borderColor: '#205C3B',
  },
  categoryChipText: {
    color: '#244B34',
    fontSize: 12,
    fontWeight: '700',
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
  },
  countText: {
    color: '#718078',
    fontSize: 12,
    fontWeight: '700',
    marginHorizontal: 22,
    marginTop: 16,
    marginBottom: 10,
  },
  listCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    borderRadius: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E6ECE7',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EF',
  },
  itemInfo: {
    flex: 1,
    paddingRight: 10,
  },
  itemDesc: {
    color: '#183D2B',
    fontSize: 15,
    fontWeight: '700',
  },
  itemMeta: {
    color: '#78847C',
    fontSize: 12,
    marginTop: 2,
  },
  itemValor: {
    fontSize: 14,
    fontWeight: '800',
  },
  incomeText: {
    color: '#205C3B',
    fontSize: 14,
    fontWeight: '800',
  },
  expenseText: {
    color: '#B42318',
    fontSize: 14,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 25,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6ECE7',
  },
  emptyIcon: {
    fontSize: 30,
  },
  emptyTitle: {
    color: '#244B34',
    fontWeight: '800',
    fontSize: 16,
    marginTop: 12,
  },
  emptyText: {
    color: '#78847C',
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
  footer: {
    height: 30,
  },
});