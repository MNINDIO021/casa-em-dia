import { supabase } from '@/lib/supabase';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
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
  tipo: TipoLancamento;
  descricao: string;
  valor: number;
  data_lancamento: string;
};

export default function HomeScreen() {
  const [nome, setNome] = useState('');
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [totalReceitas, setTotalReceitas] = useState(0);
  const [totalDespesas, setTotalDespesas] = useState(0);
  const [lancamentos, setLancamentos] = useState<LancamentoItem[]>([]);
  const [carregandoDados, setCarregandoDados] = useState(false);

  const [modalAberto, setModalAberto] = useState(false);
  const [tipoAtual, setTipoAtual] = useState<TipoLancamento>('despesa');
  const [descricao, setDescricao] = useState('');
  const [valorTexto, setValorTexto] = useState('');
  const [salvando, setSalvando] = useState(false);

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
    setFotoUri(user.user_metadata?.avatar_url ?? null);

    const [{ data: receitasData }, { data: despesasData }] = await Promise.all([
      supabase
        .from('receitas')
        .select('id, descricao, valor, data_lancamento')
        .eq('user_id', user.id)
        .order('data_lancamento', { ascending: false }),
      supabase
        .from('despesas')
        .select('id, descricao, valor, data_lancamento')
        .eq('user_id', user.id)
        .order('data_lancamento', { ascending: false }),
    ]);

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
        tipo: 'receita' as const,
        descricao: item.descricao,
        valor: Number(item.valor || 0),
        data_lancamento: item.data_lancamento,
      })),
      ...(despesasData ?? []).map((item) => ({
        id: `d-${item.id}`,
        tipo: 'despesa' as const,
        descricao: item.descricao,
        valor: Number(item.valor || 0),
        data_lancamento: item.data_lancamento,
      })),
    ].sort((a, b) => b.data_lancamento.localeCompare(a.data_lancamento));

    setTotalReceitas(somaReceitas);
    setTotalDespesas(somaDespesas);
    setLancamentos(combinados);
    setCarregandoDados(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregarResumo();
    }, [carregarResumo])
  );

  function abrirModal(tipo: TipoLancamento) {
    setTipoAtual(tipo);
    setDescricao('');
    setValorTexto('');
    setModalAberto(true);
  }

  async function handleSalvarLancamento() {
    const valorLimpo = Number(valorTexto.replace(',', '.'));
    if (!descricao.trim()) {
      Alert.alert('Atenção', 'Informe uma descrição.');
      return;
    }
    if (!valorTexto.trim() || Number.isNaN(valorLimpo) || valorLimpo <= 0) {
      Alert.alert('Atenção', 'Informe um valor maior que zero.');
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      Alert.alert('Erro', 'Sessão expirada. Entre novamente.');
      return;
    }

    setSalvando(true);
    const tabela = tipoAtual === 'receita' ? 'receitas' : 'despesas';
    const { error } = await supabase.from(tabela).insert({
      user_id: user.id,
      descricao: descricao.trim(),
      valor: valorLimpo,
    });
    setSalvando(false);

    if (error) {
      Alert.alert('Erro ao guardar', error.message);
      return;
    }

    setModalAberto(false);
    await carregarResumo();
  }

  const saldo = totalReceitas - totalDespesas;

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
          <Pressable style={styles.avatar} onPress={() => router.push('/perfil')}>
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.avatarImage} />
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

        <Text style={styles.sectionTitle}>Acesso rápido</Text>

        <View style={styles.actions}>
          <Pressable style={styles.action} onPress={() => abrirModal('despesa')}>
            <Text style={styles.actionIcon}>＋</Text>
            <Text style={styles.actionText}>Adicionar gasto</Text>
          </Pressable>
          <Pressable style={styles.action} onPress={() => abrirModal('receita')}>
            <Text style={styles.actionIcon}>↗</Text>
            <Text style={styles.actionText}>Adicionar receita</Text>
          </Pressable>
        </View>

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
              <View key={item.id} style={styles.itemRow}>
                <View>
                  <Text style={styles.itemDesc}>{item.descricao}</Text>
                  <Text style={styles.itemDate}>{item.data_lancamento}</Text>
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

        <View style={styles.footer}>
          <Text style={styles.footerText}>CASA EM DIA • FINANÇAS EM FAMÍLIA</Text>
        </View>
      </ScrollView>

      <Modal visible={modalAberto} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {tipoAtual === 'receita' ? 'Nova receita' : 'Novo gasto'}
            </Text>

            <Text style={styles.label}>Descrição</Text>
            <TextInput
              style={styles.input}
              placeholder={
                tipoAtual === 'receita' ? 'Ex.: Salário' : 'Ex.: Supermercado'
              }
              placeholderTextColor="#829087"
              value={descricao}
              onChangeText={setDescricao}
            />

            <Text style={styles.label}>Valor (R$)</Text>
            <TextInput
              style={styles.input}
              placeholder="0,00"
              placeholderTextColor="#829087"
              keyboardType="decimal-pad"
              value={valorTexto}
              onChangeText={setValorTexto}
            />

            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setModalAberto(false)}
                disabled={salvando}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, salvando && styles.buttonDisabled]}
                onPress={handleSalvarLancamento}
                disabled={salvando}>
                <Text style={styles.saveBtnText}>
                  {salvando ? 'A guardar...' : 'Guardar'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    borderWidth: 1,
    borderColor: '#E6ECE7',
  },
  actionIcon: {
    color: '#23613D',
    fontSize: 28,
    fontWeight: '600',
  },
  actionText: {
    color: '#244B34',
    fontWeight: '700',
    fontSize: 12,
    marginTop: 8,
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
    backgroundColor: '#205C3B',
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});