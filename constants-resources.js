// 四资源元数据（domain.md §1）。新增资源必须四元齐全：name/icon/unit/color/symbol。
// 渲染函数只读此常量，不硬编码颜色与单位。
export const RESOURCE_META = {
  money:  { name: '金钱', icon: '💰', unit: '元',   color: '#E74C3C', symbol: '￥' },
  time:   { name: '时间', icon: '⏰', unit: '小时', color: '#3498DB', symbol: '⏱' },
  emotion:{ name: '情感', icon: '💜', unit: '次',   color: '#9B59B6', symbol: '♥' },
  energy: { name: '精力', icon: '⚡', unit: '点',   color: '#27AE60', symbol: '⚡' }
};

export const RESOURCE_KEYS = Object.keys(RESOURCE_META);

// 每资源 × expense/income 两套分类（domain.md §2），含 name / 单字 icon / color。
export const CATEGORIES = {
  money: {
    expense: [
      { name: '餐饮', icon: '餐', color: '#E74C3C' },
      { name: '交通', icon: '行', color: '#3498DB' },
      { name: '购物', icon: '购', color: '#9B59B6' },
      { name: '娱乐', icon: '娱', color: '#E67E22' },
      { name: '医疗', icon: '医', color: '#1ABC9C' },
      { name: '教育', icon: '教', color: '#34495E' },
      { name: '居住', icon: '住', color: '#F39C12' },
      { name: '其他', icon: '其', color: '#95A5A6' }
    ],
    income: [
      { name: '工资', icon: '薪', color: '#27AE60' },
      { name: '奖金', icon: '奖', color: '#16A085' },
      { name: '投资', icon: '投', color: '#2980B9' },
      { name: '其他', icon: '收', color: '#7F8C8D' }
    ]
  },
  time: {
    expense: [
      { name: '工作', icon: '工', color: '#3498DB' },
      { name: '学习', icon: '学', color: '#9B59B6' },
      { name: '运动', icon: '动', color: '#27AE60' },
      { name: '休息', icon: '休', color: '#E67E22' }
    ],
    income: [
      { name: '高效', icon: '效', color: '#27AE60' },
      { name: '专注', icon: '专', color: '#2980B9' }
    ]
  },
  emotion: {
    expense: [
      { name: '焦虑', icon: '焦', color: '#E67E22' },
      { name: '疲惫', icon: '累', color: '#95A5A6' },
      { name: '难过', icon: '悲', color: '#34495E' },
      { name: '愤怒', icon: '怒', color: '#E74C3C' }
    ],
    income: [
      { name: '开心', icon: '喜', color: '#F1C40F' },
      { name: '平静', icon: '静', color: '#3498DB' },
      { name: '感恩', icon: '恩', color: '#27AE60' },
      { name: '满足', icon: '满', color: '#2ECC71' }
    ]
  },
  energy: {
    expense: [
      { name: '疲劳', icon: '疲', color: '#E74C3C' },
      { name: '透支', icon: '透', color: '#C0392B' }
    ],
    income: [
      { name: '充沛', icon: '满', color: '#27AE60' },
      { name: '良好', icon: '好', color: '#2ECC71' },
      { name: '一般', icon: '平', color: '#F1C40F' }
    ]
  }
};
