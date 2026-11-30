import { supabase } from '@/lib/supabase';
import { DashboardCharts } from '@/components/DashboardCharts';
import { PlanejamentoModal } from '@/components/PlanejamentoModal';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { AlertaContasCard } from '@/components/AlertaContasCard';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type TipoLancamento = 'despesa' | 'receita';

type LancamentoItem = {
  id: string;
  dbId: string | number;
  tipo: TipoLancamento;
  descricao: string;
  categoria: string;
  valor: number;
  data_lancamento: string;
};

const CATEGORIAS_DESPESA = [
  'Mercado',
  'Moradia',
  'Contas',
  'Transporte',
  'Saúde',
  'Lazer',
  'Outros',
];

const CATEGORIAS_RECEITA = [
  'Salário',
  'Freelance',
  'Vendas',
  'Investimentos',
  'Outros',
];

function formatarCampoMoeda(texto: string) {
  const digitos = texto.replace(/\D/g, '');
  if (!digitos) return '';
  const numero = Number(digitos) / 100;
  return `$ ${numero.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function converterMoedaParaNumero(texto: string): number {
  const digitos = texto.replace(/\D/g, '');
  if (!digitos) return 0;
  return Number(digitos) / 100;
}

export default function HomeScreen() {
  const [nome, setNome] = useState('');
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [totalReceitas, setTotalReceitas] = useState(0);
  const [totalDespesas, setTotalDespesas] = useState(0);
  const [lancamentos, setLancamentos] = useState<LancamentoItem[]>([]);
  const [carregandoDados, setCarregandoDados] = useState(false);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [tipoAtual, setTipoAtual] = useState<TipoLancamento>('despesa');
  const [lancamentoEditando, setLancamentoEditando] =
    useState<LancamentoItem | null>(null);
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState('Mercado');
  const [valorTexto, setValorTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [planejamentoVisivel, setPlanejamentoVisivel] = useState(false);
  const [atualizacaoPlanejamento, setAtualizacaoPlanejamento] = useState(0);
  const [mesSelecionado, setMesSelecionado] = useState(() => {
    const agora = new Date();
    return new Date(agora.getFullYear(), agora.getMonth(), 1);
  });

  const mudarMes = (delta: number) => {
    setMesSelecionado(
      (atual) => new Date(atual.getFullYear(), atual.getMonth() + delta, 1)
    );
  };

  const labelMes = mesSelecionado
    .toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    .replace(/^./, (c) => c.toUpperCase());

  const carregarResumo = useCallback(async () => {
    setCarregandoDados(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setCarregandoDados(false);
      return;
    }

    setNome(user.user_metadata?.nome ?? '');
    const avatarSalvo = user.user_metadata?.avatar_url ?? null;
    const fotoValida =
      Platform.OS === 'web' && avatarSalvo?.startsWith('file://')
        ? null
        : avatarSalvo;
    setFotoUri(fotoValida);

    const ano = mesSelecionado.getFullYear();
    const mes = mesSelecionado.getMonth();
    const inicioMes = new Date(ano, mes, 1).toISOString().slice(0, 10);
    const inicioProximoMes = new Date(ano, mes + 1, 1).toISOString().slice(0, 10);

    const [
      { data: receitasData, error: erroReceitas },
      { data: despesasData, error: erroDespesas },
    ] = await Promise.all([
      supabase
        .from('receitas')
        .select('id, descricao, categoria, valor, data_lancamento')
        .eq('user_id', user.id)
        .gte('data_lancamento', inicioMes)
        .lt('data_lancamento', inicioProximoMes)
        .order('data_lancamento', { ascending: false }),
      supabase
        .from('despesas')
        .select('id, descricao, categoria, valor, data_lancamento')
        .eq('user_id', user.id)
        .gte('data_lancamento', inicioMes)
        .lt('data_lancamento', inicioProximoMes)
        .order('data_lancamento', { ascending: false }),
    ]);

    setErroCarregamento(erroReceitas?.message ?? erroDespesas?.message ?? null);
    const somaReceitas = (receitasData ?? []).reduce(
      (acc, item) => acc + Number(item.valor || 0),
      0
    );
    const somaDespesas = (despesasData ?? []).reduce(
      (acc, item) => acc + Number(item.valor || 0),
      0
    );

    const combinados: LancamentoItem[] = [
      ...(receitasData ?? []).map((item) => ({
        id: `r-${item.id}`,
        dbId: item.id,
        tipo: 'receita' as const,
        descricao: item.descricao,
        categoria: item.categoria || 'Outros',
        valor: Number(item.valor || 0),
        data_lancamento: item.data_lancamento,
      })),
      ...(despesasData ?? []).map((item) => ({
        id: `d-${item.id}`,
        dbId: item.id,
        tipo: 'despesa' as const,
        descricao: item.descricao,
        categoria: item.categoria || 'Outros',
        valor: Number(item.valor || 0),
        data_lancamento: item.data_lancamento,
      })),
    ].sort((a, b) => b.data_lancamento.localeCompare(a.data_lancamento));

    setTotalReceitas(somaReceitas);
    setTotalDespesas(somaDespesas);
    setLancamentos(combinados);
    setCarregandoDados(false);
  }, [mesSelecionado]);

  useFocusEffect(
    useCallback(() => {
      carregarResumo();
    }, [carregarResumo])
  );

  function mostrarAviso(titulo: string, mensagem: string) {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}: ${mensagem}`);
    } else {
      Alert.alert(titulo, mensagem);
    }
  }

  function abrirModalNovo(tipo: TipoLancamento) {
    const categoriaInicial =
      tipo === 'despesa' ? CATEGORIAS_DESPESA[0] : CATEGORIAS_RECEITA[0];
    setLancamentoEditando(null);
    setTipoAtual(tipo);
    setCategoria(categoriaInicial);
    setDescricao(categoriaInicial);
    setValorTexto('');
    setModalAberto(true);
  }

  function selecionarCategoria(cat: string) {
    setCategoria(cat);
    setDescricao(cat === 'Outros' ? '' : cat);
  }

  function abrirModalEditar(item: LancamentoItem) {
    setLancamentoEditando(item);
    setTipoAtual(item.tipo);
    setDescricao(item.descricao);
    setCategoria(item.categoria || 'Outros');
    setValorTexto(String(item.valor).replace('.', ','));
    setModalAberto(true);
  }

  async function handleSalvarLancamento() {
    const valorLimpo = converterMoedaParaNumero(valorTexto);
    if (!descricao.trim()) {
      mostrarAviso('Atenção', 'Informe uma descrição.');
      return;
    }
    if (!valorTexto.trim() || Number.isNaN(valorLimpo) || valorLimpo <= 0) {
      mostrarAviso('Atenção', 'Informe um valor maior que zero.');
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      mostrarAviso('Erro', 'Sessão expirada. Entre novamente.');
      return;
    }

    setSalvando(true);
    const tabela = tipoAtual === 'receita' ? 'receitas' : 'despesas';

    const { error } = lancamentoEditando
      ? await supabase
          .from(tabela)
          .update({
            descricao: descricao.trim(),
            categoria,
            valor: valorLimpo,
          })
          .eq('id', lancamentoEditando.dbId)
          .eq('user_id', user.id)
      : await supabase.from(tabela).insert({
          user_id: user.id,
          descricao: descricao.trim(),
          categoria,
          valor: valorLimpo,
        });

    setSalvando(false);

    if (error) {
      mostrarAviso('Erro ao guardar', error.message);
      return;
    }

    setModalAberto(false);
    setLancamentoEditando(null);
    await carregarResumo();
  }

  function handleConfirmarExclusao() {
    if (!lancamentoEditando) return;

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja apagar "${lancamentoEditando.descricao}"?`)) {
        executarExclusao();
      }
      return;
    }

    Alert.alert(
      'Excluir lançamento',
      `Deseja apagar "${lancamentoEditando.descricao}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: executarExclusao,
        },
      ]
    );
  }

  async function executarExclusao() {
    if (!lancamentoEditando) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    setSalvando(true);
    const tabela = lancamentoEditando.tipo === 'receita' ? 'receitas' : 'despesas';
    const { error } = await supabase
      .from(tabela)
      .delete()
      .eq('id', lancamentoEditando.dbId)
      .eq('user_id', user.id);
    setSalvando(false);

    if (error) {
      mostrarAviso('Erro ao excluir', error.message);
      return;
    }

    setModalAberto(false);
    setLancamentoEditando(null);
    await carregarResumo();
  }

  const saldo = totalReceitas - totalDespesas;
  const ehDespesa = tipoAtual === 'despesa';
  const listaCategorias = ehDespesa ? CATEGORIAS_DESPESA : CATEGORIAS_RECEITA;

  const formatarMoeda = (valor: number) =>
    valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const iniciais = nome.trim()
    ? nome
        .trim()
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'CD';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>CONTROLE DA CASA</Text>
            <Text style={styles.title}>Casa em Dia 🏡</Text>
          </View>
<Pressable
  style={({ pressed }) => [
    styles.avatar,
    Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
    pressed && { opacity: 0.7 },
  ]}
  onPress={() => router.push('/perfil')}>
  {fotoUri ? (
    <Image
      source={{ uri: fotoUri }}
      style={styles.avatarImage}
      onError={() => setFotoUri(null)}
    />
  ) : (
    <Text style={styles.avatarText}>{iniciais}</Text>
  )}
</Pressable>
        </View>

        <View style={styles.balanceCard}>
          <Text style={styles.cardLabel}>SALDO DO MÊS</Text>
          <Text style={styles.balance}>{formatarMoeda(saldo)}</Text>
          <Text style={styles.balanceInfo}>Resumo financeiro da família</Text>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View>
              <Text style={styles.balanceInfo}>↑ Receitas</Text>
              <Text style={styles.income}>{formatarMoeda(totalReceitas)}</Text>
            </View>
            <View>
              <Text style={styles.balanceInfo}>↓ Despesas</Text>
              <Text style={styles.expense}>{formatarMoeda(totalDespesas)}</Text>
            </View>
          </View>
        </View>

        <AlertaContasCard
          gatilhoAtualizacao={atualizacaoPlanejamento}
          onAbrirPlanejamento={() => setPlanejamentoVisivel(true)}
        />

        <Text style={styles.sectionTitle}>Acesso rápido</Text>

        <View style={styles.actions}>
          <Pressable
            style={[styles.action, styles.actionExpense]}
            onPress={() => abrirModalNovo('despesa')}>
            <Text style={[styles.actionIcon, styles.expenseText]}>↓</Text>
            <Text style={[styles.actionText, styles.expenseText]}>
              Adicionar gasto
            </Text>
          </Pressable>
          <Pressable
            style={[styles.action, styles.actionIncome]}
            onPress={() => abrirModalNovo('receita')}>
            <Text style={[styles.actionIcon, styles.incomeText]}>↑</Text>
            <Text style={[styles.actionText, styles.incomeText]}>
              Adicionar receita
            </Text>
          </Pressable>
        </View>

        <Pressable
          style={styles.planningAction}
          onPress={() => setPlanejamentoVisivel(true)}>
          <Text style={styles.planningActionIcon}>🗓️</Text>
          <Text style={styles.planningActionText}>Planejamento / Boleto</Text>
        </Pressable>

        <DashboardCharts
          lancamentos={lancamentos}
          carregando={carregandoDados}
          erro={erroCarregamento}
        />

        <Text style={styles.sectionTitle}>Contas da casa</Text>

        {lancamentos.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>
              {carregandoDados ? 'A carregar lançamentos...' : 'Tudo começa por aqui!'}
            </Text>
            <Text style={styles.emptyText}>
              Quando registar gastos ou receitas, eles aparecerão nesta área.
            </Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {lancamentos.map((item) => (
              <Pressable
                key={item.id}
                style={styles.itemRow}
                onPress={() => abrirModalEditar(item)}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemDesc}>{item.descricao}</Text>
                  <Text style={styles.itemDate}>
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
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>CASA EM DIA • FINANÇAS EM FAMÍLIA</Text>
        </View>
      </ScrollView>

      <Modal visible={modalAberto} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalCard}>
            <View
              style={[
                styles.typeBadge,
                ehDespesa ? styles.typeBadgeExpense : styles.typeBadgeIncome,
              ]}>
              <Text
                style={[
                  styles.typeBadgeText,
                  ehDespesa ? styles.expenseText : styles.incomeText,
                ]}>
                {ehDespesa ? '↓ SAÍDA DE DINHEIRO' : '↑ ENTRADA DE DINHEIRO'}
              </Text>
            </View>

            <Text style={styles.modalTitle}>
              {lancamentoEditando
                ? ehDespesa
                  ? 'Editar gasto'
                  : 'Editar receita'
                : ehDespesa
                  ? 'Novo gasto'
                  : 'Nova receita'}
            </Text>

            <Text style={styles.label}>Categoria</Text>
            <View style={styles.categoryWrap}>
              {listaCategorias.map((cat) => {
                const selecionada = categoria === cat;
                return (
                  <Pressable
                    key={cat}
                    style={[
                      styles.categoryChip,
                      selecionada &&
                        (ehDespesa
                          ? styles.categoryChipExpenseActive
                          : styles.categoryChipIncomeActive),
                    ]}
                    onPress={() => selecionarCategoria(cat)}>
                    <Text
                      style={[
                        styles.categoryChipText,
                        selecionada && styles.categoryChipTextActive,
                      ]}>
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Descrição</Text>
            <TextInput
              style={styles.input}
              placeholder={ehDespesa ? 'Ex.: Supermercado' : 'Ex.: Salário'}
              placeholderTextColor="#829087"
              value={descricao}
              onChangeText={setDescricao}
            />

            <Text style={styles.label}>Valor ($)</Text>
            <TextInput
              style={styles.input}
              placeholder="$ 0,00"
              placeholderTextColor="#829087"
              keyboardType="number-pad"
              value={valorTexto}
              onChangeText={(texto) => setValorTexto(formatarCampoMoeda(texto))}
            />

            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setModalAberto(false)}
                disabled={salvando}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.saveBtn,
                  ehDespesa ? styles.saveBtnExpense : styles.saveBtnIncome,
                  salvando && styles.buttonDisabled,
                ]}
                onPress={handleSalvarLancamento}
                disabled={salvando}>
                <Text style={styles.saveBtnText}>
                  {salvando
                    ? 'A guardar...'
                    : lancamentoEditando
                      ? 'Salvar'
                      : ehDespesa
                        ? 'Registrar gasto'
                        : 'Registrar receita'}
                </Text>
              </Pressable>
            </View>

            {lancamentoEditando && (
              <Pressable
                style={styles.deleteBtn}
                onPress={handleConfirmarExclusao}
                disabled={salvando}>
                <Text style={styles.deleteBtnText}>Excluir lançamento</Text>
              </Pressable>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <PlanejamentoModal
        visivel={planejamentoVisivel}
        onFechar={() => setPlanejamentoVisivel(false)}
        onAtualizar={() => {
          carregarResumo();
          setAtualizacaoPlanejamento((prev) => prev + 1);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7F5',
  },
  header: {
    padding: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greeting: {
    color: '#718078',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: '#183D2B',
    fontSize: 27,
    fontWeight: '800',
    marginTop: 5,
  },
  avatar: {
    backgroundColor: '#DCEBE0',
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#205C3B',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    color: '#23613D',
    fontWeight: '800',
    fontSize: 15,
  },
  balanceCard: {
    backgroundColor: '#205C3B',
    marginHorizontal: 20,
    padding: 22,
    borderRadius: 20,
  },
  cardLabel: {
    color: '#D4E9DA',
    fontSize: 12,
    fontWeight: '700',
  },
  balance: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    marginTop: 10,
  },
  balanceInfo: {
    color: '#D4E9DA',
    fontSize: 13,
    marginTop: 5,
  },
  divider: {
    height: 1,
    backgroundColor: '#558268',
    marginVertical: 20,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingRight: 25,
  },
  income: {
    color: '#B9F0C9',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 5,
  },
  expense: {
    color: '#FFD0C7',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 5,
  },
  sectionTitle: {
    color: '#183D2B',
    fontSize: 19,
    fontWeight: '800',
    marginHorizontal: 22,
    marginTop: 28,
    marginBottom: 15,
  },
  actions: {
    flexDirection: 'row',
    marginHorizontal: 20,
    gap: 12,
  },
  action: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 17,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  actionExpense: {
    borderColor: '#F5C2C0',
    backgroundColor: '#FFF8F7',
  },
  actionIncome: {
    borderColor: '#C4E3CE',
    backgroundColor: '#F6FCF8',
  },
  actionIcon: {
    fontSize: 26,
    fontWeight: '800',
  },
  actionText: {
    fontWeight: '700',
    fontSize: 13,
    marginTop: 6,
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
  itemDate: {
    color: '#78847C',
    fontSize: 12,
    marginTop: 2,
  },
  itemValor: {
    fontSize: 15,
    fontWeight: '800',
  },
  incomeText: {
    color: '#205C3B',
  },
  expenseText: {
    color: '#B42318',
  },
  footer: {
    alignItems: 'center',
    padding: 25,
  },
  footerText: {
    color: '#829087',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 22,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 10,
  },
  typeBadgeExpense: {
    backgroundColor: '#FCE8E6',
  },
  typeBadgeIncome: {
    backgroundColor: '#E3F5E9',
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  modalTitle: {
    color: '#183D2B',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  label: {
    color: '#244B34',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#EEF2EF',
    borderWidth: 1,
    borderColor: '#DCE5DE',
  },
  categoryChipExpenseActive: {
    backgroundColor: '#B42318',
    borderColor: '#B42318',
  },
  categoryChipIncomeActive: {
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
  input: {
    backgroundColor: '#F5F7F5',
    borderWidth: 1,
    borderColor: '#DCE5DE',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#183D2B',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 22,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#EEF2EF',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#244B34',
    fontWeight: '700',
    fontSize: 15,
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnExpense: {
    backgroundColor: '#B42318',
  },
  saveBtnIncome: {
    backgroundColor: '#205C3B',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  deleteBtn: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FCE8E6',
    alignItems: 'center',
  },
  deleteBtnText: {
    color: '#B42318',
    fontWeight: '700',
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  planningAction: {
    marginHorizontal: 20,
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#D8E0DA',
  },
  planningActionIcon: {
    fontSize: 16,
  },
  planningActionText: {
    color: '#183D2B',
    fontSize: 14,
    fontWeight: '800',
  },
});