import { supabase } from '@/lib/supabase';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const [mensagem, setMensagem] = useState('Testando conexão...');
  const [nome, setNome] = useState('');
  const [fotoUri, setFotoUri] = useState<string | null>(null);

  React.useEffect(() => {
    async function testarConexao() {
      const { error } = await supabase.from('teste_conexao').select('*');

      if (error) {
        setMensagem('Erro: ' + error.message);
      } else {
        setMensagem('Conexão com Supabase funcionando!');
      }
    }

    testarConexao();
  }, []);

  useFocusEffect(
    useCallback(() => {
      async function carregarUsuario() {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          setNome(user.user_metadata?.nome ?? '');
          setFotoUri(user.user_metadata?.avatar_url ?? null);
        }
      }

      carregarUsuario();
    }, [])
  );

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
            style={styles.avatar}
            onPress={() => router.push('/perfil')}>
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{iniciais}</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.balanceCard}>
          <Text style={styles.cardLabel}>SALDO DO MÊS</Text>
          <Text style={styles.balance}>R$ 0,00</Text>
          <Text style={styles.balanceInfo}>Resumo financeiro da família</Text>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View>
              <Text style={styles.balanceInfo}>↑ Receitas</Text>
              <Text style={styles.income}>R$ 0,00</Text>
            </View>
            <View>
              <Text style={styles.balanceInfo}>↓ Despesas</Text>
              <Text style={styles.expense}>R$ 0,00</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Acesso rápido</Text>

        <View style={styles.actions}>
          <Pressable style={styles.action}>
            <Text style={styles.actionIcon}>＋</Text>
            <Text style={styles.actionText}>Adicionar gasto</Text>
          </Pressable>
          <Pressable style={styles.action}>
            <Text style={styles.actionIcon}>↗</Text>
            <Text style={styles.actionText}>Adicionar receita</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Contas da casa</Text>

        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyTitle}>Tudo começa por aqui!</Text>
          <Text style={styles.emptyText}>
            Quando você cadastrar suas contas, elas aparecerão nesta área.
          </Text>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>CASA EM DIA • FINANÇAS EM FAMÍLIA</Text>
          <Text style={styles.demo}>{mensagem}</Text>
        </View>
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
  demo: {
    color: '#9AA39D',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 8,
  },
});