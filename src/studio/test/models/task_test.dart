import 'package:flutter_test/flutter_test.dart';
import 'package:qtcloud_crowd_studio/models/task.dart';

TaskDetail detailWith(List<String> acceptance) => TaskDetail(
  business: '量潮课堂',
  status: '待认领',
  background: '背景',
  content: const ['阅读财报并输出 3 点摘要'],
  inputs: const ['季度财报'],
  deliverable: '摘要',
  acceptance: acceptance,
  notes: const [],
);

void main() {
  group('Task JSON 往返', () {
    test('完整字段序列化/反序列化一致', () {
      final task = Task(
        slug: 'report-summary',
        title: '撰写季度财报摘要',
        description: '摘要摘要',
        detail: detailWith(const ['摘要覆盖收入、利润、现金流']),
        status: TaskStatus.pending,
      );
      final decoded = Task.fromJson(task.toJson());
      expect(decoded.slug, 'report-summary');
      expect(decoded.title, '撰写季度财报摘要');
      expect(decoded.description, '摘要摘要');
      expect(decoded.content, '阅读财报并输出 3 点摘要');
      expect(decoded.acceptanceCriteria, '摘要覆盖收入、利润、现金流');
      expect(decoded.status, TaskStatus.pending);
      expect(decoded.toJson(), task.toJson());
    });

    test('缺失字段有兜底（detail 缺省为空）', () {
      final decoded = Task.fromJson({'slug': 't2', 'title': 'X'});
      expect(decoded.content, '');
      expect(decoded.acceptanceCriteria, '');
      expect(decoded.status, TaskStatus.pending);
    });

    test('未知状态枚举回退 pending', () {
      final decoded = Task.fromJson({
        'slug': 't3',
        'title': 'X',
        'status': 'unknown_status',
      });
      expect(decoded.status, TaskStatus.pending);
    });
  });

  group('Task 验收准则兜底（模型层约束）', () {
    Task taskWith(List<String> acceptance) => Task(
      slug: 't',
      title: 'X',
      description: 'Y',
      detail: detailWith(acceptance),
      status: TaskStatus.pending,
    );

    test('验收准则为空 → 不能发布', () {
      expect(taskWith(const []).canPublish, isFalse);
    });

    test('验收准则全空白 → 不能发布', () {
      expect(taskWith(const ['   ']).canPublish, isFalse);
    });

    test('验收准则非空 → 可以发布', () {
      expect(taskWith(const ['交付文档通过评审']).canPublish, isTrue);
    });
  });

  group('Task 状态流', () {
    test('pending → reviewing → done', () {
      Task t = Task(
        slug: 't',
        title: 'X',
        description: 'Y',
        detail: detailWith(const ['Z']),
        status: TaskStatus.pending,
      );
      t = t.copyWith(status: TaskStatus.reviewing);
      expect(t.status, TaskStatus.reviewing);
      t = t.copyWith(status: TaskStatus.done);
      expect(t.status, TaskStatus.done);
    });
  });
}
