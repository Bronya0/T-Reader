<script setup lang="ts">
</script>

<template>
  <slot />
</template>

<style lang="scss">
page {
  --color-ink: #2b2218;
  --color-paper: #f4e4bc;
  --color-paper-strong: #ead39d;
  --color-night: #16181d;
  --color-night-surface: #22262d;
  --color-night-ink: #d8d9db;
  --color-accent: #bb7a2a;
  --color-accent-deep: #8f5316;
  --color-border: rgba(72, 53, 30, 0.12);
  --shadow-card: 0 20rpx 48rpx rgba(48, 33, 17, 0.12);
  background: #f6ecd4;
  color: var(--color-ink);
  font-family: "PingFang SC", "Hiragino Sans GB", sans-serif;
}

view,
text,
button,
input,
textarea,
scroll-view {
  box-sizing: border-box;
}

button {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
}

button::after {
  border: 0;
}
</style>