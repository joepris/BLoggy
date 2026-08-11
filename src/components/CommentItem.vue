<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Notyf } from 'notyf'
import api from '../api'
import { useUserStore } from '@/stores/user'

const props = defineProps({
  blogId: {
    type: String,
    required: true,
  },
  comment: {
    type: Object,
    required: true,
  },
  usernames: {
    type: Object,
    default: () => ({}),
  },
})

const emit = defineEmits(['updated'])

const notyf = new Notyf()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const saving = ref(false)
const editing = ref(false)
const editingText = ref('')

const isLoggedIn = computed(() => Boolean(userStore.user.id))

const canEdit = computed(() => {
  if (!isLoggedIn.value) return false
  return String(props.comment.userId) === String(userStore.user.id)
})

const canDelete = computed(() => {
  if (!isLoggedIn.value) return false
  return (
    String(props.comment.userId) === String(userStore.user.id) ||
    userStore.user.isAdmin
  )
})

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

function authorName(userId) {
  return props.usernames[userId] || 'Unknown author'
}

function reactionCount(list) {
  return list?.length ?? 0
}

function hasReacted(list) {
  if (!isLoggedIn.value || !list) return false
  return list.some((id) => String(id) === String(userStore.user.id))
}

async function requireAuth() {
  if (isLoggedIn.value) return true
  router.push({ name: 'Login', query: { redirect: route.fullPath } })
  return false
}

function startEdit() {
  editing.value = true
  editingText.value = props.comment.comment
}

function cancelEdit() {
  editing.value = false
  editingText.value = ''
}

async function saveComment() {
  if (!editingText.value.trim()) {
    notyf.error('Comment cannot be empty.')
    return
  }

  saving.value = true
  try {
    const response = await api.patch(
      `/blogs/${props.blogId}/comments/${props.comment._id}`,
      { comment: editingText.value.trim() }
    )
    emit('updated', response.blog?.comments ?? [])
    cancelEdit()
    notyf.success(response.message || 'Comment updated successfully')
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not update comment.')
  } finally {
    saving.value = false
  }
}

async function deleteComment() {
  if (
    !confirm(
      'Are you sure you want to delete this comment? This cannot be undone.'
    )
  ) {
    return
  }

  try {
    const response = await api.delete(
      `/blogs/${props.blogId}/comments/${props.comment._id}`
    )
    emit('updated', response.blog?.comments ?? [])
    notyf.success(response.message || 'Comment deleted successfully')
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not delete comment.')
  }
}

async function likeComment() {
  if (!(await requireAuth())) return
  try {
    const response = await api.post(
      `/blogs/${props.blogId}/comments/${props.comment._id}/like`
    )
    emit('updated', response.blog?.comments ?? [])
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not update like.')
  }
}

async function dislikeComment() {
  if (!(await requireAuth())) return
  try {
    const response = await api.post(
      `/blogs/${props.blogId}/comments/${props.comment._id}/dislike`
    )
    emit('updated', response.blog?.comments ?? [])
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not update dislike.')
  }
}
</script>

<template>
  <div class="comment-item rounded p-3">
    <div class="d-flex justify-content-between gap-2 mb-2">
      <div class="small text-secondary">
        <strong class="text-dark">{{ authorName(comment.userId) }}</strong>
        <span class="mx-1">·</span>
        {{ formatDate(comment.date) }}
      </div>
      <div v-if="canEdit || canDelete" class="d-flex gap-1">
        <button
          v-if="canEdit"
          type="button"
          class="btn btn-sm btn-outline-primary"
          @click="startEdit"
        >
          Edit
        </button>
        <button
          v-if="canDelete"
          type="button"
          class="btn btn-sm btn-outline-danger"
          @click="deleteComment"
        >
          Delete
        </button>
      </div>
    </div>

    <form v-if="editing" @submit.prevent="saveComment">
      <textarea
        v-model="editingText"
        class="form-control mb-2"
        rows="3"
        required
      ></textarea>
      <div class="d-flex gap-2">
        <button type="submit" class="btn btn-sm btn-primary" :disabled="saving">
          Save
        </button>
        <button
          type="button"
          class="btn btn-sm btn-outline-secondary"
          @click="cancelEdit"
        >
          Cancel
        </button>
      </div>
    </form>
    <template v-else>
      <p class="mb-2" style="white-space: pre-wrap">{{ comment.comment }}</p>
      <div class="d-flex gap-2">
        <button
          type="button"
          class="btn btn-sm"
          :class="hasReacted(comment.likes) ? 'btn-success' : 'btn-outline-success'"
          @click="likeComment"
        >
          <i class="bi bi-hand-thumbs-up me-1"></i>{{ reactionCount(comment.likes) }}
        </button>
        <button
          type="button"
          class="btn btn-sm"
          :class="hasReacted(comment.dislikes) ? 'btn-danger' : 'btn-outline-danger'"
          @click="dislikeComment"
        >
          <i class="bi bi-hand-thumbs-down me-1"></i>{{ reactionCount(comment.dislikes) }}
        </button>
      </div>
    </template>
  </div>
</template>
