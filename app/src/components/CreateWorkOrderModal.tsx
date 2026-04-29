import { useEffect } from 'react';
import { Form, Input, message, Modal, Radio, Select } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchDevices } from '../api/devices';
import { createWorkOrder } from '../api/workOrders';
import { HttpError } from '../api/client';
import type { CreateWorkOrderInput, Priority } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  defaultDeviceId?: string;
}

interface FormValues {
  title: string;
  description: string;
  deviceId: string;
  priority: Priority;
}

export function CreateWorkOrderModal({ open, onClose, defaultDeviceId }: Props) {
  const [form] = Form.useForm<FormValues>();
  const qc = useQueryClient();

  // Cross-building device list (no buildingId filter) for the dropdown.
  const { data: devices } = useQuery({
    queryKey: ['devices', 'all'],
    queryFn: () => fetchDevices(),
    enabled: open,
  });

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        title: '',
        description: '',
        deviceId: defaultDeviceId ?? '',
        priority: 'medium',
      });
    }
  }, [open, defaultDeviceId, form]);

  const mutation = useMutation({
    mutationFn: (input: CreateWorkOrderInput) => createWorkOrder(input),
    onSuccess: (wo) => {
      message.success(`工单 ${wo.id} 创建成功`);
      qc.invalidateQueries({ queryKey: ['workOrders'] });
      onClose();
    },
    onError: (err) => {
      const msg =
        err instanceof HttpError
          ? `${err.status} ${err.message}`
          : err instanceof Error
            ? err.message
            : String(err);
      message.error(`创建失败：${msg}`);
    },
  });

  return (
    <Modal
      title="创建工单"
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={mutation.isPending}
      okText="提交"
      cancelText="取消"
      destroyOnClose
    >
      <Form<FormValues>
        form={form}
        layout="vertical"
        onFinish={(values) => mutation.mutate(values)}
        initialValues={{ priority: 'medium' }}
      >
        <Form.Item
          label="标题"
          name="title"
          rules={[{ required: true, message: '请填写标题' }]}
        >
          <Input placeholder="例如：B1 电梯门故障修复" maxLength={60} />
        </Form.Item>
        <Form.Item label="描述" name="description">
          <Input.TextArea rows={3} placeholder="请描述问题现象、发生时间等" maxLength={500} />
        </Form.Item>
        <Form.Item
          label="关联设备"
          name="deviceId"
          rules={[{ required: true, message: '请选择关联设备' }]}
        >
          <Select
            showSearch
            placeholder="选择设备"
            options={(devices ?? []).map((d) => ({
              value: d.id,
              label: `${d.name}（${d.buildingId}-${d.floor}F · ${d.typeName}）`,
            }))}
            filterOption={(input, opt) =>
              ((opt?.label as string) ?? '').toLowerCase().includes(input.toLowerCase())
            }
          />
        </Form.Item>
        <Form.Item
          label="优先级"
          name="priority"
          rules={[{ required: true }]}
        >
          <Radio.Group>
            <Radio value="high">高</Radio>
            <Radio value="medium">中</Radio>
            <Radio value="low">低</Radio>
          </Radio.Group>
        </Form.Item>
      </Form>
    </Modal>
  );
}
