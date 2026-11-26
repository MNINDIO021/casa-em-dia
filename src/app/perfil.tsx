import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/lib/supabase';

export default function PerfilScreen() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    async function carregarPerfil() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        setEmail(user.email ?? '');
        setNome(user.user_metadata?.nome ?? '');
        setFotoUri(user.user_metadata?.avatar_url ?? null);
      }
    }

    carregarPerfil();
  }, []);

  async function escolherFoto() {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      Alert.alert(
        'Permissão necessária',
        'Autorize o acesso à galeria para escolher uma foto de perfil.'
      );
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!resultado.canceled) {
      setFotoUri(resultado.assets[0].uri);
    }
  }

  async function handleSalvar() {
    if (!nome.trim()) {
      Alert.alert('Atenção', 'Informe o seu nome.');
      return;
    }

    setSalvando(true);
    const { error } = await supabase.auth.updateUser({
      data: {
        nome: nome.trim(),
        avatar_url: fotoUri,
      },
    });
    setSalvando(false);

    if (error) {
      Alert.alert('Erro ao salvar', error.message);
      return;
    }

    Alert.alert('Sucesso', 'Seus dados foram atualizados!');
  }

  function handleSair() {
    Alert.alert('Sair da conta', 'Deseja mesmo sair do Casa em Dia?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.auth.signOut();
          if (error) {
            Alert.alert('Erro ao sair', error.message);
          }
        },
      },
    ]);
  }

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
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>← Voltar</Text>
          </Pressable>
          <Text style={styles.topTitle}>Meu Perfil</Text>
          <View style={{ width: 64 }} />
        </View>

        <View style={styles.avatarSection}>
          <Pressable onPress={escolherFoto} style={styles.avatarWrapper}>
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>{iniciais}</Text>
              </View>
            )}
          </Pressable>
          <Pressable onPress={escolherFoto}>
            <Text style={styles.changePhotoText}>Alterar foto de perfil</Text>
          </Pressable>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Nome</Text>
          <TextInput
            style={styles.input}
            placeholder="Seu nome"
            placeholderTextColor="#829087"
            value={nome}
            onChangeText={setNome}
          />

          <Text style={styles.label}>E-mail</Text>
          <TextInput
            style={[styles.input, styles.inputDisabled]}
            value={email}
            editable={false}
          />

          <Pressable
            style={[styles.saveButton, salvando && styles.buttonDisabled]}
            onPress={handleSalvar}
            disabled={salvando}>
            <Text style={styles.saveButtonText}>
              {salvando ? 'Salvando...' : 'Salvar alterações'}
            </Text>
          </Pressable>
        </View>

        <Pressable style={styles.logoutButton} onPress={handleSair}>
          <Text style={styles.logoutText}>Sair da conta</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7F5',
  },
  content: {
    padding: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  backButton: {
    paddingVertical: 6,
    paddingRight: 10,
  },
  backText: {
    color: '#205C3B',
    fontSize: 15,
    fontWeight: '700',
  },
  topTitle: {
    color: '#183D2B',
    fontSize: 18,
    fontWeight: '800',
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarWrapper: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#205C3B',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    flex: 1,
    backgroundColor: '#DCEBE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#23613D',
    fontSize: 30,
    fontWeight: '800',
  },
  changePhotoText: {
    color: '#205C3B',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 12,
  },
  form: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6ECE7',
  },
  label: {
    color: '#244B34',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 12,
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
  inputDisabled: {
    opacity: 0.65,
  },
  saveButton: {
    backgroundColor: '#205C3B',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 22,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  logoutButton: {
    marginTop: 20,
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#F7C6C6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: {
    color: '#B42318',
    fontSize: 15,
    fontWeight: '700',
  },
});