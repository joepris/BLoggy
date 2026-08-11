<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Modal } from 'bootstrap'
import { Notyf } from 'notyf'
import api from '../api'
import { useUserStore } from '@/stores/user'

const notyf = new Notyf()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const loading = ref(true)
const saving = ref(false)
const blogs = ref([])
const searchQuery = ref('')
const usernames = ref({})
const createModalEl = ref(null)
let createModal = null

const form = reactive({
  title: '',
  content: '',
})

const mineOnly = computed(() => Boolean(route.meta.mineOnly))
const isLoggedIn = computed(() => Boolean(userStore.user.id))
const pageTitle = computed(() => (mineOnly.value ? 'My Blogs' : 'All Blogs'))
const pageSubtitle = computed(() =>
  mineOnly.value
    ? 'Posts you have published on BLoggy'
    : 'Browse the latest entries in the blog log'
)

const filteredBlogs = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  if (!query) return blogs.value
  return blogs.value.filter((blog) =>
    String(blog.title ?? '')
      .toLowerCase()
      .includes(query)
  )
})

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

function authorName(userId) {
  return usernames.value[userId] || 'Unknown author'
}

function excerpt(content) {
  if (!content) return ''
  return content.length > 180 ? `${content.slice(0, 180)}…` : content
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

async function loadBlogs() {
  loading.value = true
  blogs.value = []

  try {
    const endpoint = mineOnly.value ? '/blogs/my' : '/blogs/'
    const response = await api.get(endpoint)
    blogs.value = response.blogs ?? []
  } catch (error) {
    if (error.status === 404) {
      blogs.value = []
    } else {
      console.error(error)
      notyf.error(error.message || 'Could not load blogs.')
    }
  } finally {
    loading.value = false
  }
}

function openCreateModal() {
  if (!isLoggedIn.value) {
    router.push({ name: 'Login', query: { redirect: route.fullPath } })
    return
  }

  form.title = ''
  form.content = ''
  createModal?.show()
}

async function createBlog() {
  if (!form.title.trim() || !form.content.trim()) {
    notyf.error('Title and content are required.')
    return
  }

  saving.value = true
  try {
    const response = await api.post('/blogs/', {
      title: form.title.trim(),
      content: form.content.trim(),
    })
    notyf.success(response.message || 'Blog created successfully')
    createModal?.hide()
    await loadBlogs()
    if (response.blog?._id) {
      router.push({ name: 'BlogDetail', params: { id: response.blog._id } })
    }
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not create blog.')
  } finally {
    saving.value = false
  }
}

async function deleteBlog(blog) {
  if (
    !confirm(
      `Are you sure you want to delete "${blog.title}"? This cannot be undone.`
    )
  ) {
    return
  }

  try {
    const response = await api.delete(`/blogs/${blog._id}`)
    notyf.success(response.message || 'Blog deleted successfully')
    await loadBlogs()
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not delete blog.')
  }
}

function canDelete(blog) {
  return (
    isLoggedIn.value &&
    (String(blog.userId) === String(userStore.user.id) || userStore.user.isAdmin)
  )
}

onMounted(async () => {
  if (createModalEl.value) {
    createModal = new Modal(createModalEl.value)
  }
  await Promise.all([loadUsernames(), loadBlogs()])
})

watch(
  () => route.name,
  () => {
    searchQuery.value = ''
    loadBlogs()
  }
)
</script>

<template>
  <div class="container">
    <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-4">
      <div>
        <h1 class="h2 mb-1">{{ pageTitle }}</h1>
        <p class="text-secondary mb-0">{{ pageSubtitle }}</p>
      </div>

      <div class="d-flex flex-wrap gap-2">
        <RouterLink
          class="btn"
          :class="mineOnly ? 'btn-outline-primary' : 'btn-primary'"
          :to="{ name: 'Blogs' }"
        >
          All Blogs
        </RouterLink>
        <RouterLink
          v-if="isLoggedIn"
          class="btn"
          :class="mineOnly ? 'btn-primary' : 'btn-outline-primary'"
          :to="{ name: 'MyBlogs' }"
        >
          My Blogs
        </RouterLink>
        <button type="button" class="btn btn-dark" @click="openCreateModal">
          <i class="bi bi-plus-lg me-1"></i>New Blog
        </button>
      </div>
    </div>

    <div class="mb-4">
      <label for="blog-search" class="form-label visually-hidden">Search by title</label>
      <div class="input-group">
        <span class="input-group-text">
          <i class="bi bi-search"></i>
        </span>
        <input
          id="blog-search"
          v-model="searchQuery"
          type="search"
          class="form-control"
          placeholder="Search blogs by title..."
        />
      </div>
    </div>

    <div v-if="loading" class="text-center py-5">
      <div class="spinner-border text-primary" role="status">
        <span class="visually-hidden">Loading blogs...</span>
      </div>
    </div>

    <div
      v-else-if="blogs.length === 0"
      class="card page-card text-center"
    >
      <div class="card-body p-5">
        <i class="bi bi-journal-x display-5 text-secondary mb-3"></i>
        <h2 class="h4 mb-2">No blogs yet</h2>
        <p class="text-secondary mb-4">
          {{
            mineOnly
              ? 'You have not published any blogs. Start your first entry.'
              : 'There are no blog posts to show right now.'
          }}
        </p>
        <button type="button" class="btn btn-primary" @click="openCreateModal">
          Write a blog
        </button>
      </div>
    </div>

    <div
      v-else-if="filteredBlogs.length === 0"
      class="card page-card text-center"
    >
      <div class="card-body p-5">
        <i class="bi bi-search display-5 text-secondary mb-3"></i>
        <h2 class="h4 mb-2">No matching blogs</h2>
        <p class="text-secondary mb-0">
          No posts match “{{ searchQuery.trim() }}”. Try another title.
        </p>
      </div>
    </div>

    <div v-else class="row g-4">
      <div v-for="blog in filteredBlogs" :key="blog._id" class="col-md-6 col-xl-4">
        <article class="card blog-card h-100">
          <div class="card-body d-flex flex-column">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
              <h2 class="h5 mb-0">
                <RouterLink
                  class="link-primary text-decoration-none"
                  :to="{ name: 'BlogDetail', params: { id: blog._id } }"
                >
                  {{ blog.title }}
                </RouterLink>
              </h2>
              <span class="badge text-bg-dark">
                {{ blog.comments?.length ?? 0 }}
                <i class="bi bi-chat-left-text ms-1"></i>
              </span>
            </div>

            <p class="text-secondary small mb-2">
              <i class="bi bi-person me-1"></i>{{ authorName(blog.userId) }}
              <span class="mx-1">·</span>
              <i class="bi bi-calendar3 me-1"></i>{{ formatDate(blog.date) }}
            </p>

            <p class="blog-excerpt flex-grow-1 mb-3">{{ excerpt(blog.content) }}</p>

            <div class="d-flex flex-wrap gap-2 small text-secondary mb-3">
              <span>
                <i class="bi bi-hand-thumbs-up me-1"></i>{{ blog.likes?.length ?? 0 }}
              </span>
              <span>
                <i class="bi bi-hand-thumbs-down me-1"></i>{{ blog.dislikes?.length ?? 0 }}
              </span>
            </div>

            <div class="d-flex gap-2 mt-auto">
              <RouterLink
                class="btn btn-outline-primary btn-sm"
                :to="{ name: 'BlogDetail', params: { id: blog._id } }"
              >
                Read more
              </RouterLink>
              <button
                v-if="canDelete(blog)"
                type="button"
                class="btn btn-outline-danger btn-sm"
                @click="deleteBlog(blog)"
              >
                Delete
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>

    <div ref="createModalEl" class="modal fade" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <form @submit.prevent="createBlog">
            <div class="modal-header border-0">
              <h2 class="modal-title h5">New Blog</h2>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label for="blog-title" class="form-label">Title</label>
                <input
                  id="blog-title"
                  v-model="form.title"
                  type="text"
                  class="form-control"
                  placeholder="Give your post a title"
                  required
                />
              </div>
              <div class="mb-0">
                <label for="blog-content" class="form-label">Content</label>
                <textarea
                  id="blog-content"
                  v-model="form.content"
                  class="form-control"
                  rows="6"
                  placeholder="Write your blog entry..."
                  required
                ></textarea>
              </div>
            </div>
            <div class="modal-footer border-0">
              <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">
                Cancel
              </button>
              <button type="submit" class="btn btn-primary" :disabled="saving">
                <span
                  v-if="saving"
                  class="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                ></span>
                Publish
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>
