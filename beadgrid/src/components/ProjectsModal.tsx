import { FolderOpen, Trash2 } from 'lucide-react'
import type { SavedProject } from '../types'
import { formatProjectDate } from '../lib/storage'
import { Modal } from './Modal'

interface ProjectsModalProps {
  open: boolean
  projects: SavedProject[]
  onLoad: (project: SavedProject) => void
  onDelete: (id: string) => void
  onClose: () => void
}

export function ProjectsModal({ open, projects, onLoad, onDelete, onClose }: ProjectsModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="我的作品"
      subtitle="保存在这台设备的浏览器里，最多保留 12 张图纸。"
      size="large"
    >
      {projects.length === 0 ? (
        <div className="empty-library">
          <span className="empty-library__icon"><FolderOpen size={26} /></span>
          <h3>还没有保存过图纸</h3>
          <p>在制作台点右上角的「保存」，你的图纸就会出现在这里。</p>
        </div>
      ) : (
        <div className="project-grid">
          {projects.map((project) => (
            <article className="project-card" key={project.id}>
              <button className="project-card__open" onClick={() => onLoad(project)}>
                <span className="project-card__thumb">
                  {project.thumbnail ? (
                    <img src={project.thumbnail} alt={`${project.name} 缩略图`} />
                  ) : (
                    <FolderOpen size={28} />
                  )}
                </span>
                <span className="project-card__info">
                  <strong>{project.name}</strong>
                  <small>
                    {project.width} × {project.height} · {formatProjectDate(project.updatedAt)}
                  </small>
                </span>
              </button>
              <button
                className="project-card__delete"
                aria-label={`删除 ${project.name}`}
                onClick={() => {
                  if (window.confirm(`删除「${project.name}」？删除后无法恢复。`)) onDelete(project.id)
                }}
              >
                <Trash2 size={15} />
              </button>
            </article>
          ))}
        </div>
      )}
    </Modal>
  )
}
