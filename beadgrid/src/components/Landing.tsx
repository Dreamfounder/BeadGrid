import { useMemo } from 'react'
import {
  ArrowRight,
  Check,
  Download,
  Github,
  Heart,
  ImagePlus,
  Layers,
  MousePointer2,
  Palette,
  Printer,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { GITHUB_URL } from '../config'
import { getPalette } from '../data/palettes'
import { SAMPLES, getSamplePattern } from '../data/samples'
import { countBeads, getColorUsage } from '../lib/pattern'
import { Logo } from './Logo'
import { StaticPattern } from './StaticPattern'

interface LandingProps {
  onStart: (mode?: 'upload' | 'ai') => void
  onOpenSample: (id: string) => void
}

const palette = getPalette('hama')

export function Landing({ onStart, onOpenSample }: LandingProps) {
  const samples = useMemo(
    () =>
      SAMPLES.map((sample) => {
        const pattern = getSamplePattern(sample.id, 'hama')
        const usage = getColorUsage(pattern, palette)
        return {
          ...sample,
          pattern,
          usage,
          beads: countBeads(pattern),
        }
      }),
    [],
  )
  const hero = samples[0]

  return (
    <div className="landing">
      <header className="site-header">
        <div className="container header-inner">
          <a href="#top" className="logo-link" aria-label="豆格首页">
            <Logo />
          </a>
          <nav className="site-nav" aria-label="主导航">
            <a href="#how">怎么用</a>
            <a href="#features">功能</a>
            <a href="#gallery">灵感</a>
            <a href="#faq">常见问题</a>
          </nav>
          <div className="header-actions">
            <a className="icon-link" href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="GitHub">
              <Github size={19} />
            </a>
            <button className="button button--ink button--small" onClick={() => onStart('upload')}>
              开始制作
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero__texture" aria-hidden="true" />
          <div className="container hero__grid">
            <div className="hero__copy">
              <span className="eyebrow">
                <Sparkles size={14} />
                AI × 拼豆图纸生成器
              </span>
              <h1>
                把喜欢的图，
                <br />
                变成<span className="hero__highlight">一颗颗拼豆</span>。
              </h1>
              <p className="hero__lead">
                上传照片，或让 AI 帮你画一张。自动匹配真实豆色、生成带四边坐标和逐格色号的方格图纸，
                还能逐颗微调。图片只在浏览器里处理，不上传服务器。
              </p>
              <div className="hero__actions">
                <button className="button button--coral button--big" onClick={() => onStart('upload')}>
                  <ImagePlus size={19} />
                  上传图片，开始拼
                  <ArrowRight size={17} />
                </button>
                <button className="button button--paper button--big" onClick={() => onStart('ai')}>
                  <Wand2 size={18} />
                  让 AI 帮我画
                </button>
              </div>
              <ul className="trust-list">
                <li><Check size={14} /> 免登录</li>
                <li><ShieldCheck size={14} /> 本地处理</li>
                <li><Heart size={14} /> 免费开源</li>
              </ul>
            </div>

            <div className="hero__visual" aria-label="橘子猫拼豆图纸预览">
              <div className="tape tape--left" aria-hidden="true" />
              <div className="hero-card">
                <div className="hero-card__top">
                  <span className="hero-card__label">
                    <span className="status-dot" />
                    今日图纸
                  </span>
                  <span className="mini-pill">Hama 色卡</span>
                </div>
                <div className="hero-card__pattern">
                  <StaticPattern
                    pattern={hero.pattern}
                    palette={palette}
                    label="橘子猫 16 × 16 拼豆预览"
                  />
                </div>
                <div className="hero-card__meta">
                  <div>
                    <strong>{hero.title}</strong>
                    <span>{hero.caption}</span>
                  </div>
                  <div className="hero-card__numbers">
                    <span>{hero.pattern.width} × {hero.pattern.height}</span>
                    <span>{hero.usage.length} 色</span>
                  </div>
                </div>
                <div className="hero-card__legend">
                  {hero.usage.slice(0, 6).map((item) => (
                    <span key={item.color.code} title={`${item.color.code} ${item.color.name}`}>
                      <i style={{ background: item.color.hex }} />
                      {item.color.code}
                    </span>
                  ))}
                  {hero.usage.length > 6 && (
                    <span className="legend-more">+{hero.usage.length - 6}</span>
                  )}
                </div>
              </div>
              <div className="float-sticker float-sticker--beads">
                <span className="bead-stack" aria-hidden="true">
                  <i style={{ background: '#FF6B57' }} />
                  <i style={{ background: '#FFC94A' }} />
                  <i style={{ background: '#6FC7A0' }} />
                </span>
                <strong>{hero.beads} 颗</strong>
                <small>已经替你数好啦</small>
              </div>
              <div className="float-sticker float-sticker--ai">
                <Sparkles size={15} />
                <span>AI 也能画</span>
              </div>
              <div className="doodle-arrow" aria-hidden="true">
                <svg viewBox="0 0 90 52" fill="none">
                  <path d="M3 8c20 29 45 39 78 27" stroke="#2D2922" strokeWidth="2" strokeLinecap="round" />
                  <path d="m72 28 10 7-12 4" stroke="#2D2922" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
          </div>

          <div className="container hero__foot">
            <span>支持 JPG / PNG / WebP</span>
            <span className="dot-sep">·</span>
            <span>自动去白底</span>
            <span className="dot-sep">·</span>
            <span>Hama / Perler / MARD 色卡</span>
            <span className="dot-sep">·</span>
            <span>29 / 32 / 48 / 64 / 96 格</span>
          </div>
        </section>

        <div className="marquee-band" aria-hidden="true">
          <div className="marquee-band__track">
            {Array.from({ length: 2 }).map((_, group) => (
              <div className="marquee-band__group" key={group}>
                {['AI 生成图案', '照片转拼豆', '真实豆色匹配', '逐颗编辑', '打印图纸', '材料清单', '本地处理'].map((text) => (
                  <span key={text}>
                    {text}
                    <Sparkles size={15} />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <section className="section how" id="how">
          <div className="container">
            <div className="section-heading">
              <span className="section-kicker">HOW IT WORKS</span>
              <h2>三步，把灵感落到拼豆板上</h2>
              <p>不用学软件，不用手动数格子。从一张图到一张能照着拼的图纸。</p>
            </div>
            <div className="steps">
              <article className="step-card">
                <span className="step-number">01</span>
                <div className="step-icon step-icon--coral"><ImagePlus size={23} /></div>
                <h3>放进一张图</h3>
                <p>上传照片、插画、截图，或者写一句话让 AI 生成一张全新的图案。</p>
                <span className="step-tag">图片 / AI</span>
              </article>
              <article className="step-card">
                <span className="step-number">02</span>
                <div className="step-icon step-icon--blue"><Palette size={23} /></div>
                <h3>自动配成豆色</h3>
                <p>按真实品牌色卡做感知匹配，还能限制用色数，避免买一堆用不完的豆。</p>
                <span className="step-tag">8–40 色可调</span>
              </article>
              <article className="step-card">
                <span className="step-number">03</span>
                <div className="step-icon step-icon--mint"><Printer size={23} /></div>
                <h3>导出图纸开拼</h3>
                <p>打印带坐标和色号的图纸，导出效果图、采购清单，照着拼就不会错。</p>
                <span className="step-tag">PNG / PDF / CSV</span>
              </article>
            </div>
          </div>
        </section>

        <section className="section features" id="features">
          <div className="container">
            <div className="section-heading section-heading--left">
              <span className="section-kicker">MADE FOR BEAD PEOPLE</span>
              <h2>不只是一张马赛克图</h2>
              <p>每一个功能，都是真的坐到拼豆板前会用到的东西。</p>
            </div>
            <div className="bento">
              <article className="bento-card bento-card--ai">
                <div className="bento-ai__top">
                  <span className="spark-badge"><Sparkles size={14} /> AI STUDIO</span>
                  <span className="bento-ai__free">免配置可用</span>
                </div>
                <h3>一句话，生成专属图案</h3>
                <p>描述你想要的画面，AI 先生成插画，再自动转成拼豆图纸。支持接入自己的 API。</p>
                <div className="ai-demo" aria-hidden="true">
                  <div className="ai-demo__prompt">“一只戴草莓帽的橘猫，正面坐姿”</div>
                  <div className="ai-demo__result">
                    <div className="ai-demo__canvas">
                      <StaticPattern pattern={samples[2].pattern} palette={palette} maxCell={8} />
                    </div>
                    <div className="ai-demo__meta">
                      <span className="ai-demo__done"><Check size={11} /> 生成完成</span>
                      <strong>自动配色图纸</strong>
                      <small>匹配真实豆色 · 可打印</small>
                      <div className="ai-demo__beads">
                        {['#FF9F52', '#FFF4E2', '#E8494F', '#4FAE6B', '#FFC94A'].map((color) => (
                          <i key={color} style={{ background: color }} />
                        ))}
                        <span>已配好</span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>

              <article className="bento-card bento-card--palette">
                <div className="bento-icon"><Palette size={21} /></div>
                <h3>真实豆色，不是随便取色</h3>
                <p>Hama、Perler、MARD 221 三套色卡，按 Lab 感知距离匹配，图纸和手里的豆更接近。</p>
                <div className="palette-swatches" aria-hidden="true">
                  {['#E5ECF1', '#E9C704', '#D14803', '#B4060E', '#EA8AA5', '#712297', '#025BC3', '#027643', '#3E271A', '#141315'].map((color) => (
                    <i key={color} style={{ background: color }} />
                  ))}
                </div>
                <span className="card-foot">3 套品牌色卡 · 221+ 色</span>
              </article>

              <article className="bento-card bento-card--edit">
                <div className="bento-icon"><MousePointer2 size={21} /></div>
                <h3>最后一颗，由你决定</h3>
                <p>画笔、橡皮、油漆桶、取色器，像画画一样修图。撤销重做都在，改坏也不怕。</p>
                <div className="edit-demo" aria-hidden="true">
                  {Array.from({ length: 36 }).map((_, index) => (
                    <i
                      key={index}
                      className={index === 14 || index === 15 || index === 21 ? 'is-selected' : ''}
                      style={{
                        background:
                          index === 14 ? '#FF6B57' : index === 15 ? '#FFC94A' : index === 21 ? '#5A9BE6' : index % 7 === 0 ? '#EADFCB' : '#F5EDDE',
                      }}
                    />
                  ))}
                </div>
              </article>

              <article className="bento-card bento-card--export">
                <div className="bento-icon"><Download size={21} /></div>
                <h3>拿去就能用</h3>
                <p>高清图纸、豆豆效果图、CSV 材料清单，打印或存档都方便。</p>
                <div className="export-demo" aria-hidden="true">
                  <span><Printer size={15} /> 图纸 PNG</span>
                  <span><Layers size={15} /> 效果图</span>
                  <span><Download size={15} /> CSV 清单</span>
                </div>
              </article>

              <article className="bento-card bento-card--privacy">
                <div className="privacy-orb"><ShieldCheck size={26} /></div>
                <div>
                  <h3>图片不出门</h3>
                  <p>所有转换都在你的浏览器完成。不用注册，不会把照片传到我们的服务器。</p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="section gallery" id="gallery">
          <div className="container">
            <div className="section-heading section-heading--split">
              <div>
                <span className="section-kicker">START WITH A SAMPLE</span>
                <h2>没想好拼什么？先玩一张</h2>
              </div>
              <button className="button button--paper" onClick={() => onStart('ai')}>
                <Sparkles size={16} />
                AI 生成一张
              </button>
            </div>
            <div className="gallery-grid">
              {samples.map((sample, index) => (
                <button
                  className="sample-card"
                  key={sample.id}
                  onClick={() => onOpenSample(sample.id)}
                  style={{ '--sample-accent': sample.accent } as React.CSSProperties}
                >
                  <div className="sample-card__top">
                    <span className="sample-badge">{sample.badge}</span>
                    <span className="sample-index">0{index + 1}</span>
                  </div>
                  <div className="sample-card__art">
                    <StaticPattern pattern={sample.pattern} palette={palette} maxCell={18} label={`${sample.title}预览`} />
                  </div>
                  <div className="sample-card__info">
                    <div>
                      <h3>{sample.title}</h3>
                      <p>{sample.caption}</p>
                    </div>
                    <span className="sample-open">
                      打开
                      <ArrowRight size={15} />
                    </span>
                  </div>
                  <div className="sample-card__meta">
                    <span>{sample.pattern.width} × {sample.pattern.height}</span>
                    <span>{sample.usage.length} 色</span>
                    <span>{sample.beads} 颗</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="section faq" id="faq">
          <div className="container faq__grid">
            <div className="faq__intro">
              <span className="section-kicker">FAQ</span>
              <h2>第一次拼豆，<br />也能直接上手</h2>
              <p>还有疑问？先把图做出来，再慢慢研究。</p>
              <button className="button button--ink" onClick={() => onStart('upload')}>
                打开制作台
                <ArrowRight size={16} />
              </button>
            </div>
            <div className="faq__list">
              {[
                {
                  q: '生成的图纸可以直接照着拼吗？',
                  a: '可以。方格模式会显示网格、四边行列号和每个格子的品牌色号，结合作色清单就能照着摆豆。拼豆板数量按 29×29 标准方板统计。',
                },
                {
                  q: 'AI 生成的图为什么还需要转换？',
                  a: 'AI 生图模型输出的是普通图片，不是精确的拼豆网格。豆格会把它降采样到指定格数，再匹配到真实豆色，所以得到的是可执行的图纸，而不只是一张看起来像拼豆的图。',
                },
                {
                  q: '我的照片会被上传吗？',
                  a: '不会。图片转换、配色、导出全部在浏览器本地完成。只有你主动使用 AI 生成时，提示词才会发送给你选择的 AI 服务商。',
                },
                {
                  q: '颜色数量怎么选？',
                  a: '新手建议 10–18 色。颜色越少越好买豆，但细节会减少。想还原照片可以拉到 24–32 色；如果只想做小图，6–10 色反而更清爽。',
                },
                {
                  q: '可以商用吗？',
                  a: '豆格本身是 MIT 开源项目，可以自由使用和修改。AI 生成图片的版权归属取决于你使用的 AI 服务商条款；上传他人作品时也请留意版权。',
                },
                {
                  q: '免费 AI 一直转圈怎么办？',
                  a: '免密钥模式使用公共 AI 服务，高峰期可能排队或限流。可以稍后重试，或在 AI 设置中填入智谱、OpenAI、硅基流动等服务商的 API Key。',
                },
              ].map((item) => (
                <details className="faq-item" key={item.q}>
                  <summary>
                    <span>{item.q}</span>
                    <span className="faq-plus" aria-hidden="true">+</span>
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="section final-cta">
          <div className="container">
            <div className="cta-card">
              <div className="cta-card__copy">
                <span className="spark-badge spark-badge--paper"><Sparkles size={14} /> READY WHEN YOU ARE</span>
                <h2>今天想拼点什么？</h2>
                <p>从一张照片，或者一个念头开始。剩下的交给豆格。</p>
                <div className="cta-card__actions">
                  <button className="button button--paper button--big" onClick={() => onStart('upload')}>
                    <ImagePlus size={18} />
                    上传图片
                  </button>
                  <button className="button button--ghost-light button--big" onClick={() => onStart('ai')}>
                    <Wand2 size={18} />
                    AI 生成
                  </button>
                </div>
              </div>
              <div className="cta-card__art" aria-hidden="true">
                {['#FF6B57', '#FFC94A', '#6FC7A0', '#5A9BE6', '#F5B6CD', '#FFF4E2'].map((color, index) => (
                  <span key={color} style={{ background: color, '--i': index } as React.CSSProperties} />
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-brand">
            <Logo />
            <p>把像素变成手里的温度。</p>
          </div>
          <div className="footer-links">
            <a href="#how">使用指南</a>
            <a href="#faq">常见问题</a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              <Github size={15} />
              GitHub
            </a>
          </div>
          <p className="footer-note">
            基于 MIT 协议开源 · 色卡数据来自开放社区 · 色值为屏幕近似值，请以实物色卡为准
          </p>
        </div>
      </footer>
    </div>
  )
}
