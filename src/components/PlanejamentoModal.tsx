import { supabase } from '@/lib/supabase';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

export type ContaPlanejada = {
  id: string;
  user_id: string;
  tipo_conta: string;
  descricao: string;
  valor: number;
  data_vencimento: string;
  pago: boolean;
};

type Props = {
  visivel: boolean;
  onFechar: () => void;
  onAtualizar?: () => void;
};

function formatarMoeda(valor: number) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarDataBr(dataIso: string) {
  const parte = dataIso.slice(0, 10);
  const [ano, mes, dia] = parte.split('-');
  if (!ano || !mes || !dia) return dataIso;
  return `${dia}/${mes}/${ano}`;
}

function aplicarMascaraData(texto: string) {
  const digitos = texto.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

function converterDataParaIso(texto: string): string | null {
  const limpo = texto.trim();
  const br = limpo.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) {
    const dia = Number(br[1]);
    const mes = Number(br[2]);
    if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return null;
    return `${br[3]}-${br[2]}-${br[1]}`;
  }
  const iso = limpo.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    return `${iso[1]}-${iso[2]}-${iso[3]}`;
  }
  return null;
}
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
export function PlanejamentoModal({ visivel, onFechar, onAtualizar }: Props) {
  const [contas, setContas] = useState<ContaPlanejada[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const [descricao, setDescricao] = useState('');
  const [valorTexto, setValorTexto] = useState('');
  const [vencimentoTexto, setVencimentoTexto] = useState('');

  const carregarContas = useCallback(async () => {
    setCarregando(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setContas([]);
      setCarregando(false);
      return;
    }

    const { data, error } = await supabase
      .from('planejamento_contas')
      .select('id, user_id, tipo_conta, descricao, valor, data_vencimento, pago')
      .eq('user_id', user.id)
      .order('data_vencimento', { ascending: true });

    if (error) {
      Alert.alert('Erro ao carregar planejamento', error.message);
    } else {
      setContas(
        (data ?? []).map((item) => ({
          ...item,
          valor: Number(item.valor || 0),
        }))
      );
    }
    setCarregando(false);
  }, []);

  useEffect(() => {
    if (visivel) {
      carregarContas();
    }
  }, [visivel, carregarContas]);

  async function salvarConta() {
const valorLimpo = converterMoedaParaNumero(valorTexto);    const dataIso = converterDataParaIso(vencimentoTexto);

    if (!descricao.trim()) {
      Alert.alert('Atenção', 'Informe a descrição da conta ou boleto.');
      return;
    }
    if (!valorLimpo || valorLimpo <= 0) {
      Alert.alert('Atenção', 'Informe um valor válido maior que zero.');
      return;
    }
    if (!dataIso) {
      Alert.alert('Atenção', 'Digite a data de vencimento completa (DD/MM/AAAA).');
      return;
    }

    setSalvando(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSalvando(false);
      Alert.alert('Sessão expirada', 'Entre novamente na sua conta.');
      return;
    }

    const { error } = await supabase.from('planejamento_contas').insert({
      user_id: user.id,
      tipo_conta: 'Conta',
      descricao: descricao.trim(),
      valor: valorLimpo,
      data_vencimento: dataIso,
      pago: false,
    });

    setSalvando(false);

    if (error) {
      Alert.alert('Erro ao salvar', error.message);
      return;
    }

    setDescricao('');
    setValorTexto('');
    setVencimentoTexto('');
    await carregarContas();
    onAtualizar?.();
  }

  async function alternarPago(conta: ContaPlanejada) {
    const { error } = await supabase
      .from('planejamento_contas')
      .update({ pago: !conta.pago })
      .eq('id', conta.id);

    if (error) {
      Alert.alert('Erro ao atualizar', error.message);
      return;
    }

    await carregarContas();
    onAtualizar?.();
  }

  async function excluirConta(id: string) {
    const { error } = await supabase
      .from('planejamento_contas')
      .delete()
      .eq('id', id);

    if (error) {
      Alert.alert('Erro ao excluir', error.message);
      return;
    }

    await carregarContas();
    onAtualizar?.();
  }

  const totalPendente = contas
    .filter((c) => !c.pago)
    .reduce((acc, c) => acc + c.valor, 0);

  return (
    <Modal visible={visivel} animationType="slide" transparent onRequestClose={onFechar}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Planejamento e Boletos</Text>
              <Text style={styles.subtitle}>
                A pagar: {formatarMoeda(totalPendente)}
              </Text>
            </View>
            <Pressable style={styles.closeBtn} onPress={onFechar}>
              <Text style={styles.closeText}>Fechar</Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            <Text style={styles.label}>Descrição</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: Boleto condomínio, Conta de luz"
              placeholderTextColor="#8B968F"
              value={descricao}
              onChangeText={setDescricao}
            />

            <View style={styles.rowInputs}>
              <View style={styles.colHalf}>
                <Text style={styles.label}>Valor ($)</Text>
<TextInput
  style={styles.input}
  placeholder="$ 0,00"
  placeholderTextColor="#8B968F"
  keyboardType="number-pad"
  value={valorTexto}
  onChangeText={(texto) => setValorTexto(formatarCampoMoeda(texto))}
/>
              </View>
              <View style={styles.colHalf}>
                <Text style={styles.label}>Vencimento</Text>
                <TextInput
                  style={styles.input}
                  placeholder="DD/MM/AAAA"
                  placeholderTextColor="#8B968F"
                  keyboardType="number-pad"
                  maxLength={10}
                  value={vencimentoTexto}
                  onChangeText={(texto) => setVencimentoTexto(aplicarMascaraData(texto))}
                />
              </View>
            </View>

            <Pressable
              style={[styles.saveBtn, salvando && styles.btnDisabled]}
              onPress={salvarConta}
              disabled={salvando}>
              {salvando ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Salvar conta futura</Text>
              )}
            </Pressable>

            <Text style={styles.listTitle}>Próximos vencimentos</Text>

            {carregando ? (
              <ActivityIndicator style={styles.loader} color="#183D2B" />
            ) : contas.length === 0 ? (
              <Text style={styles.emptyText}>
                Nenhuma conta futura cadastrada ainda.
              </Text>
            ) : (
              contas.map((conta) => (
                <View
                  key={conta.id}
                  style={[styles.itemCard, conta.pago && styles.itemCardPago]}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemTipo}>
                      Vence em {formatarDataBr(conta.data_vencimento)}
                    </Text>
                    <Text style={[styles.itemDesc, conta.pago && styles.textoRiscado]}>
                      {conta.descricao}
                    </Text>
                    <Text style={styles.itemValor}>{formatarMoeda(conta.valor)}</Text>
                  </View>

                  <View style={styles.itemActions}>
                    <Pressable
                      style={[styles.statusBtn, conta.pago ? styles.btnReabrir : styles.btnPagar]}
                      onPress={() => alternarPago(conta)}>
                      <Text style={styles.statusBtnText}>
                        {conta.pago ? 'Pago' : 'Marcar pago'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.delBtn}
                      onPress={() => excluirConta(conta.id)}>
                      <Text style={styles.delBtnText}>Excluir</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#183D2B',
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
    marginTop: 2,
  },
  closeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F2F5F3',
  },
  closeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#183D2B',
  },
  scrollContent: {
    paddingBottom: 24,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D8E0DA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FAFBF9',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  colHalf: {
    flex: 1,
  },
  saveBtn: {
    marginTop: 14,
    backgroundColor: '#183D2B',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  listTitle: {
    marginTop: 20,
    marginBottom: 10,
    fontSize: 15,
    fontWeight: '800',
    color: '#183D2B',
  },
  loader: {
    marginVertical: 16,
  },
  emptyText: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    paddingVertical: 16,
  },
  itemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F9FBF9',
    borderWidth: 1,
    borderColor: '#E6ECE7',
    marginBottom: 10,
    gap: 10,
  },
  itemCardPago: {
    opacity: 0.65,
    backgroundColor: '#F1F5F2',
  },
  itemInfo: {
    flex: 1,
  },
  itemTipo: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
  },
  itemDesc: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginTop: 2,
  },
  textoRiscado: {
    textDecorationLine: 'line-through',
  },
  itemValor: {
    fontSize: 13,
    fontWeight: '800',
    color: '#183D2B',
    marginTop: 3,
  },
  itemActions: {
    gap: 6,
    alignItems: 'flex-end',
  },
  statusBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  btnPagar: {
    backgroundColor: '#2E7D32',
  },
  btnReabrir: {
    backgroundColor: '#4B5563',
  },
  statusBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  delBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  delBtnText: {
    color: '#B42318',
    fontSize: 11,
    fontWeight: '700',
  },
});