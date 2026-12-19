/// 任务模型（事：任务审核）。
///
/// 任务契约以 qtclass 任务书为准：slug 标识、description 摘要、detail 结构化任务书；
/// 众包侧只额外维护审核生命周期 [status]。
library;

enum TaskStatus {
  /// 待审核（待发布）
  pending,

  /// 审核中（已发布）
  reviewing,

  /// 已完成（验收通过）
  done;

  static TaskStatus fromJson(String? value) {
    return TaskStatus.values.firstWhere(
      (s) => s.name == value,
      orElse: () => TaskStatus.pending,
    );
  }
}

class TaskDetail {
  const TaskDetail({
    required this.business,
    this.category,
    required this.status,
    required this.background,
    required this.content,
    required this.inputs,
    required this.deliverable,
    required this.acceptance,
    required this.notes,
  });

  final String business;
  final String? category;

  /// 业务显示状态（如「待认领」），不是学员进度
  final String status;
  final String background;
  final List<String> content;
  final List<String> inputs;
  final String deliverable;
  final List<String> acceptance;
  final List<String> notes;

  factory TaskDetail.fromJson(Map<String, dynamic> json) {
    List<String> strings(String key) {
      final raw = json[key];
      if (raw is List) return raw.map((e) => '$e').toList();
      return const [];
    }

    return TaskDetail(
      business: json['business'] as String? ?? '',
      category: json['category'] as String?,
      status: json['status'] as String? ?? '',
      background: json['background'] as String? ?? '',
      content: strings('content'),
      inputs: strings('inputs'),
      deliverable: json['deliverable'] as String? ?? '',
      acceptance: strings('acceptance'),
      notes: strings('notes'),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'business': business,
      if (category != null) 'category': category,
      'status': status,
      'background': background,
      'content': content,
      'inputs': inputs,
      'deliverable': deliverable,
      'acceptance': acceptance,
      'notes': notes,
    };
  }
}

class Task {
  const Task({
    required this.slug,
    required this.title,
    required this.description,
    required this.detail,
    required this.status,
  });

  final String slug;
  final String title;
  final String description;
  final TaskDetail detail;
  final TaskStatus status;

  /// 内容清单（任务要做什么）
  String get content => detail.content.join('；');

  /// 验收准则（怎么算交付达标）
  String get acceptanceCriteria => detail.acceptance.join('；');

  /// 验收准则兜底：说不清验收 = 不能发布（模型层约束）。
  bool get canPublish =>
      detail.acceptance.any((line) => line.trim().isNotEmpty);

  Task copyWith({
    String? slug,
    String? title,
    String? description,
    TaskDetail? detail,
    TaskStatus? status,
  }) {
    return Task(
      slug: slug ?? this.slug,
      title: title ?? this.title,
      description: description ?? this.description,
      detail: detail ?? this.detail,
      status: status ?? this.status,
    );
  }

  factory Task.fromJson(Map<String, dynamic> json) {
    final rawDetail = json['detail'];
    final detailJson = rawDetail is Map<String, dynamic>
        ? rawDetail
        : <String, dynamic>{};
    return Task(
      slug: json['slug'] as String? ?? '',
      title: json['title'] as String? ?? '',
      description: json['description'] as String? ?? '',
      detail: TaskDetail.fromJson(detailJson),
      status: TaskStatus.fromJson(json['status'] as String?),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'slug': slug,
      'title': title,
      'description': description,
      'detail': detail.toJson(),
      'status': status.name,
    };
  }
}
