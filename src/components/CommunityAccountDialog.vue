<template>
  <q-dialog v-model="open" :persistent="busy">
    <q-card class="q-pa-sm" style="width: 360px; max-width: 90vw">
      <q-card-section class="text-h6">星图账号</q-card-section>
      <q-card-section v-if="account">
        <div>已登录为 {{ account.username }}</div>
        <q-btn flat color="primary" label="退出登录" :loading="busy" @click="submit('logout')" />
      </q-card-section>
      <q-form v-else @submit="submit(mode)">
        <q-tabs v-model="mode" active-color="primary" align="justify" :disable="busy">
          <q-tab name="login" label="登录" :disable="busy" />
          <q-tab name="register" label="注册" :disable="busy" />
        </q-tabs>
        <q-card-section class="q-gutter-sm">
          <q-input
            v-model.trim="username"
            outlined
            label="用户名"
            autocomplete="username"
            maxlength="24"
            :disable="busy"
            required
          />
          <q-input
            v-model="password"
            outlined
            label="密码"
            type="password"
            :autocomplete="mode === 'register' ? 'new-password' : 'current-password'"
            maxlength="128"
            :disable="busy"
            required
          />
          <div v-if="mode === 'register'" class="text-caption">
            用户名使用 3–24 位字母、数字或下划线，密码至少 10 个字符。
          </div>
          <q-btn
            type="submit"
            color="primary"
            :label="mode === 'register' ? '注册' : '登录'"
            :loading="busy"
          />
        </q-card-section>
      </q-form>
      <q-card-section v-if="error" role="alert" class="text-negative">{{ error }}</q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { requestAccount, type CommunityAccount } from '@/services/communityApi';

const open = defineModel<boolean>({ required: true });
const account = defineModel<CommunityAccount | null>('account', { required: true });
const mode = ref<'login' | 'register'>('login');
const username = ref('');
const password = ref('');
const busy = ref(false);
const error = ref('');

watch(open, (visible) => {
  if (!visible) {
    error.value = '';
    password.value = '';
  }
});

async function submit(action: 'register' | 'login' | 'logout') {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    account.value = await requestAccount(
      action,
      action === 'logout' ? undefined : { username: username.value, password: password.value },
    );
    password.value = '';
    if (account.value) open.value = false;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '账号操作失败';
  } finally {
    busy.value = false;
  }
}
</script>
