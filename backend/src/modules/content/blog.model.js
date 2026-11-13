import mongoose from 'mongoose'

const blogPostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    excerpt: { type: String, default: '' },
    body: { type: String, default: '' },
    coverUrl: String,
    isPublished: { type: Boolean, default: false },
    publishedAt: Date,
  },
  { timestamps: true },
)

export const BlogPost = mongoose.model('BlogPost', blogPostSchema)
