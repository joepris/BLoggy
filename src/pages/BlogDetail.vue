<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Modal } from 'bootstrap'
import { Notyf } from 'notyf'
import api from '../api'
import { useUserStore } from '@/stores/user'
import CommentSection from '@/components/CommentSection.vue'

const props = defineProps({
  id: {
    type: String,
    required: true,
  },
})

const notyf = new Notyf()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const loading = ref(true)
const saving = ref(false)
const blog = ref(null)
const usernames = ref({})

const editModalEl = ref(null)
let editModal = null

const editForm = reactive({
  title: '',
  content: '',
})

const isLoggedIn = computed(() => Boolean(userStore.user.id))

const isBlogOwner = computed(() => {
  if (!blog.value || !isLoggedIn.value) return false
  return String(blog.value.userId) === String(userStore.user.id)
})

const canDeleteBlog = computed(() => {
  if (!blog.value || !isLoggedIn.value) return false
  return isBlogOwner.value || userStore.user.isAdmin
})

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

function authorName(userId) {
  return usernames.value[userId] || 'Unknown author'
}

async function loadUsernames() {
  try {
    const response = await api.get('/users/')
    const map = {}
    for (const user of response.users ?? []) {
      map[user._id] = user.username
    }
    usernames.value = map
  } catch (error) {
    console.error(error)
  }
}

async function loadBlog() {
  loading.value = true
  try {
    const response = await api.get(`/blogs/${props.id}`)
    blog.value = response.blog ?? null
  } catch (error) {
    console.error(error)
    blog.value = null
    notyf.error(error.message || 'Could not load blog.')
  } finally {
    loading.value = false
  }
}

function openEditModal() {
  if (!blog.value) return
  editForm.title = blog.value.title
  editForm.content = blog.value.content
  editModal?.show()
}

async function updateBlog() {
  if (!editForm.title.trim() || !editForm.content.trim()) {
    notyf.error('Title and content are required.')
    return
  }

  saving.value = true
  try {
    const response = await api.patch(`/blogs/${props.id}`, {
      title: editForm.title.trim(),
      content: editForm.content.trim(),
    })
    blog.value = response.blog
    notyf.success(response.message || 'Blog updated successfully')
    editModal?.hide()
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not update blog.')
  } finally {
    saving.value = false
  }
}

async function deleteBlog() {
  if (!blog.value) return
  if (
    !confirm(
      `Are you sure you want to delete "${blog.value.title}"? This cannot be undone.`
    )
  ) {
    return
  }

  try {
    const response = await api.delete(`/blogs/${props.id}`)
    notyf.success(response.message || 'Blog deleted successfully')
    router.push({ name: 'Blogs' })
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not delete blog.')
  }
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

async function likeBlog() {
  if (!(await requireAuth())) return
  try {
    const response = await api.post(`/blogs/${props.id}/like`)
    blog.value = response.blog
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not update like.')
  }
}

async function dislikeBlog() {
  if (!(await requireAuth())) return
  try {
    const response = await api.post(`/blogs/${props.id}/dislike`)
    blog.value = response.blog
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not update dislike.')
  }
}

async function shareBlog() {
  const url = window.location.href
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
    } else {
      const input = document.createElement('input')
      input.value = url
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
    }
    notyf.success('Link copied to clipboard')
  } catch (error) {
    console.error(error)
    notyf.error('Could not copy link.')
  }
}

onMounted(async () => {
  if (editModalEl.value) {
    editModal = new Modal(editModalEl.value)
  }
  await Promise.all([loadUsernames(), loadBlog()])
})

watch(
  () => props.id,
  () => {
    loadBlog()
  }
)
</script>

<template>
  <div class="container">
    <div class="mb-3">
      <RouterLink class="btn btn-outline-secondary btn-sm" :to="{ name: 'Blogs' }">
        <i class="bi bi-arrow-left me-1"></i>Back to blogs
      </RouterLink>
    </div>

    <div v-if="loading" class="text-center py-5">
      <div class="spinner-border text-primary" role="status">
        <span class="visually-hidden">Loading blog...</span>
      </div>
    </div>

    <div v-else-if="!blog" class="card page-card text-center">
      <div class="card-body p-5">
        <h1 class="h4 mb-2">Blog not found</h1>
        <p class="text-secondary mb-4">This post may have been removed.</p>
        <RouterLink class="btn btn-primary" :to="{ name: 'Blogs' }">
          Browse blogs
        </RouterLink>
      </div>
    </div>

    <template v-else>
      <article class="card page-card mb-4">
        <div class="card-body p-4 p-md-5">
          <div class="d-flex flex-column flex-md-row justify-content-between gap-3 mb-3">
            <div>
              <h1 class="h2 mb-2">{{ blog.title }}</h1>
              <p class="text-secondary mb-0">
                <i class="bi bi-person me-1"></i>{{ authorName(blog.userId) }}
                <span class="mx-1">·</span>
                <i class="bi bi-calendar3 me-1"></i>{{ formatDate(blog.date) }}
              </p>
            </div>
            <div
              v-if="isBlogOwner || canDeleteBlog"
              class="d-flex gap-2 align-items-start"
            >
              <button
                v-if="isBlogOwner"
                type="button"
                class="btn btn-outline-primary btn-sm"
                @click="openEditModal"
              >
                <i class="bi bi-pencil me-1"></i>Edit
              </button>
              <button
                v-if="canDeleteBlog"
                type="button"
                class="btn btn-outline-danger btn-sm"
                @click="deleteBlog"
              >
                <i class="bi bi-trash me-1"></i>Delete
              </button>
            </div>
          </div>

          <div class="border-top pt-4" style="white-space: pre-wrap">{{ blog.content }}</div>

          <div class="d-flex flex-wrap gap-2 mt-4">
            <button
              type="button"
              class="btn btn-sm"
              :class="hasReacted(blog.likes) ? 'btn-success' : 'btn-outline-success'"
              @click="likeBlog"
            >
              <i class="bi bi-hand-thumbs-up me-1"></i>{{ reactionCount(blog.likes) }}
            </button>
            <button
              type="button"
              class="btn btn-sm"
              :class="hasReacted(blog.dislikes) ? 'btn-danger' : 'btn-outline-danger'"
              @click="dislikeBlog"
            >
              <i class="bi bi-hand-thumbs-down me-1"></i>{{ reactionCount(blog.dislikes) }}
            </button>
            <button
              type="button"
              class="btn btn-sm btn-outline-secondary"
              @click="shareBlog"
            >
              <i class="bi bi-share me-1"></i>Share
            </button>
          </div>
        </div>
      </article>

      <CommentSection :blog-id="blog._id" />
    </template>

    <div ref="editModalEl" class="modal fade" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <form @submit.prevent="updateBlog">
            <div class="modal-header border-0">
              <h2 class="modal-title h5">Edit Blog</h2>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label for="edit-title" class="form-label">Title</label>
                <input
                  id="edit-title"
                  v-model="editForm.title"
                  type="text"
                  class="form-control"
                  required
                />
              </div>
              <div class="mb-0">
                <label for="edit-content" class="form-label">Content</label>
                <textarea
                  id="edit-content"
                  v-model="editForm.content"
                  class="form-control"
                  rows="6"
                  required
                ></textarea>
              </div>
            </div>
            <div class="modal-footer border-0">
              <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">
                Cancel
              </button>
              <button type="submit" class="btn btn-primary" :disabled="saving">
                Save changes
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>
