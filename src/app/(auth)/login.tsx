import { supabase } from '@/lib/supabase';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [enviandoRecuperacao, setEnviandoRecuperacao] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !senha) {
      Alert.alert('Atenção', 'Preencha o e-mail e a senha.');
      return;
    }

    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    });
    setCarregando(false);

    if (error) {
      Alert.alert('Erro ao entrar', 'E-mail ou senha incorretos.');
      return;
    }

    router.replace('/(app)');
  }

  async function handleEsqueciSenha() {
    if (!email.trim()) {
      Alert.alert(
        'Informe seu e-mail',
        'Digite o e-mail da sua conta no campo acima e toque em "Esqueci minha senha" novamente.'
      );
      return;
    }

    setEnviandoRecuperacao(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setEnviandoRecuperacao(false);

    if (error) {
      Alert.alert('Erro ao enviar e-mail', error.message);
      return;
    }

    Alert.alert(
      'E-mail enviado',
      'Se este e-mail estiver cadastrado, você receberá um link para redefinir sua senha. Verifique também a caixa de spam.'
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <Text style={styles.subtitle}>CONTROLE DA CASA</Text>
          <Text style={styles.title}>Casa em Dia 🏡</Text>
          <Text style={styles.description}>
            Entre com sua conta para acompanhar as finanças da família.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>E-mail</Text>
          <TextInput
            style={styles.input}
            placeholder="seu@email.com"
            placeholderTextColor="#829087"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Senha</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Digite sua senha"
              placeholderTextColor="#829087"
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              value={senha}
              onChangeText={setSenha}
            />
            <Pressable
              style={styles.toggleButton}
              onPress={() => setMostrarSenha((prev) => !prev)}>
              <Text style={styles.toggleText}>
                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
              </Text>
            </Pressable>
          </View>

          <Pressable
            style={styles.forgotButton}
            onPress={handleEsqueciSenha}
            disabled={enviandoRecuperacao}>
            <Text style={styles.forgotText}>
              {enviandoRecuperacao ? 'Enviando e-mail...' : 'Esqueci minha senha'}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.button, carregando && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={carregando}>
            <Text style={styles.buttonText}>
              {carregando ? 'Entrando...' : 'Entrar'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.registerLink}
            onPress={() => router.push('/(auth)/cadastro')}>
            <Text style={styles.registerText}>
              Não tem conta? <Text style={styles.registerTextBold}>Criar conta</Text>
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7F5',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  header: {
    marginBottom: 24,
  },
  subtitle: {
    color: '#718078',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: '#183D2B',
    fontSize: 30,
    fontWeight: '800',
    marginTop: 6,
  },
  description: {
    color: '#637269',
    fontSize: 14,
    marginTop: 8,
    lineHeight: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E6ECE7',
  },
  label: {
    color: '#244B34',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 10,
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
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F7F5',
    borderWidth: 1,
    borderColor: '#DCE5DE',
    borderRadius: 12,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#183D2B',
  },
  toggleButton: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  toggleText: {
    color: '#205C3B',
    fontSize: 13,
    fontWeight: '700',
  },
  forgotButton: {
    alignSelf: 'flex-end',
    marginTop: 10,
    paddingVertical: 4,
  },
  forgotText: {
    color: '#205C3B',
    fontSize: 13,
    fontWeight: '700',
  },
  button: {
    backgroundColor: '#205C3B',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 18,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  registerLink: {
    alignItems: 'center',
    marginTop: 18,
  },
  registerText: {
    color: '#637269',
    fontSize: 14,
  },
  registerTextBold: {
    color: '#205C3B',
    fontWeight: '700',
  },
});